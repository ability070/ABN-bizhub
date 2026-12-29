// Professional plan: answers a customer's chat message, even when the seller is offline.
import { auth, db } from './_lib.js'
const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []
const naira = (k) => '₦' + (k / 100).toLocaleString('en-NG')
const WAIT = 'Thanks for your message. We have received it and will reply shortly.'
export default async function handler(req, res) {
  try {
    const { uid } = await auth.verifyIdToken((req.headers.authorization || '').replace('Bearer ', ''))
    const store = db.doc('stores/' + req.body.slug), owner = (await store.get()).data()?.owner
    if (!owner) return res.status(404).end()
    const plan = (await db.doc('subscriptions/' + owner).get()).data()
    const biz = (await db.doc('businesses/' + owner).get()).data()
    if (plan?.plan !== 'professional' || plan.suspended || plan.endsAt < Date.now() || biz?.ai?.auto === false) return res.json({ replied: false })
    const chat = (await store.collection('messages').where('thread', '==', uid).get()).docs.map((d) => d.data()).sort((a, b) => a.at - b.at)
    const last = chat.at(-1)
    if (last?.from !== 'customer' || chat.filter((m) => m.ai && m.at > Date.now() - 36e5).length >= 20) return res.json({ replied: false })
    const products = (biz.products ?? []).filter((p) => p.published), asked = new Set(words(last.text))
    const taught = (biz.ai?.pairs ?? []).find((p) => { const q = words(p.q); return q.length && q.filter((w) => asked.has(w)).length / q.length >= 0.6 })
    let text = taught?.a
    if (!text && process.env.ANTHROPIC_API_KEY) {
      const system = `You reply to customers of the shop ${biz.name}. Products: ${products.map((p) => `${p.name} ${naira(p.price)}, stock ${p.stock}`).join('; ')}. Owner instructions: ${biz.ai?.style ?? ''}. Reply briefly in the customer's language. Never invent facts and never say a payment was received.`
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 1000, system, messages: [{ role: 'user', content: chat.slice(-10).map((m) => `${m.from}: ${m.text}`).join('\n') + '\n\nWrite only the next reply.' }] }) })
      if (r.ok) text = (await r.json()).content?.find((c) => c.type === 'text')?.text
    }
    if (!text) {
      const p = products.find((x) => words(x.name).some((w) => asked.has(w)))
      if (p) text = `${p.name} is ${naira(p.price)} and ${p.stock > 0 ? 'in stock' : 'sold out'}.`
      else if (/\b(pay|payment|account|transfer)\b/i.test(last.text) && biz.bank?.account) text = `Please pay by transfer to ${biz.bank.holder}, ${biz.bank.bank}, ${biz.bank.account}.`
      else if (!chat.some((m) => m.text === WAIT)) text = WAIT
    }
    if (!text) return res.json({ replied: false })
    const id = 'ai-' + last.id
    await store.collection('messages').doc(id).create({ id, thread: uid, from: 'business', text, at: Date.now(), ai: true })
    res.json({ replied: true })
  } catch (e) { console.error(e); res.status(400).json({ replied: false }) }
}
