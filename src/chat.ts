import { Biz, Msg, PLANS, Training, naira, uid, useStore } from './store'
export const appKey = () => localStorage.getItem('abn-key') ?? ''
const words = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []
// best taught answer: at least 60% of the taught question's words appear
const taught = (t: string, tr: Training) => { const w = new Set(words(t)); return tr.pairs.map((p) => { const q = words(p.q); return { a: p.a, s: q.filter((x) => w.has(x)).length / (q.length || 1) } }).sort((a, b) => b.s - a.s).find((p) => p.s >= 0.6)?.a }
function rules(t: string, biz?: Biz) {
  if (!biz) {
    if (/price|plan|cost|how much/i.test(t)) return `Starter is ${naira(PLANS.starter.price)} a month and Professional is ${naira(PLANS.professional.price)} a month.`
    if (/trial/i.test(t)) return 'The free trial lasts 7 days. You can pay at any time under Subscription.'
    if (/pay|renew|upgrade/i.test(t)) return 'Open Subscription, then choose “Renew or change plan”.'
    return ''
  }
  const p = biz.products.find((x) => x.published && words(x.name).some((w) => words(t).includes(w)))
  return p ? `Hello! ${p.name} is ${naira(p.price)} and ${p.stock > 0 ? 'in stock' : 'sold out'}. You can order here: ${location.origin}/s/${biz.slug}` : ''
}
/** biz omitted = the admin's assistant. Returns '' when it does not know. */
export async function answer(history: Msg[], tr: Training, biz?: Biz) {
  const last = history[history.length - 1]?.text ?? ''
  const hit = taught(last, tr)
  if (hit) return hit
  if (appKey()) try {
    const facts = biz ? `You reply for the shop ${biz.name}. Products: ${biz.products.filter((p) => p.published).map((p) => `${p.name} ${naira(p.price)}, stock ${p.stock}`).join('; ')}.` : `You are ABN BizHub support. Starter ${naira(PLANS.starter.price)}/month, Professional ${naira(PLANS.professional.price)}/month, 7-day trial.`
    const system = `${facts}\nOwner instructions: ${tr.style}\nExamples: ${JSON.stringify(tr.pairs)}\nReply briefly in the customer's language. Never invent facts, payments or promises.`
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-key': appKey() }, body: JSON.stringify({ system, history: history.slice(-10).map((m) => `${m.from}: ${m.text}`).join('\n') }) })
    if (r.ok) { const { text } = await r.json(); if (text) return text as string }
  } catch { /* offline: fall through */ }
  return rules(last, biz)
}
export const add = (slug: string, ...m: Msg[]) => useStore.getState().patch(slug, (b) => ({ messages: [...(b.messages ?? []), ...m] }))
export async function send(slug: string, thread: string, from: Msg['from'], text: string, extra: Partial<Msg> = {}) {
  add(slug, { id: uid(), thread, from, text, at: Date.now(), ...extra })
  const s = useStore.getState(), b = s.accounts[slug], support = thread === 'admin'
  const auto = support ? from === 'business' && s.adminAI.auto : from === 'customer' && b.ai?.auto
  if (!auto) return
  const reply = await answer(b.messages!.filter((m) => m.thread === thread), support ? s.adminAI : b.ai!, support ? undefined : b)
  if (reply) add(slug, { id: uid(), thread, from: support ? 'assistant' : 'business', text: reply, at: Date.now(), ai: true })
}
