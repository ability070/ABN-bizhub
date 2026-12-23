// Messenger and Instagram via Meta's Graph API. WhatsApp and TikTok need webhooks plus a database.
const G = 'https://graph.facebook.com/' + (process.env.META_API_VERSION || 'v23.0')
export default async function handler(req, res) {
  const { APP_KEY, META_PAGE_ID: page, META_PAGE_TOKEN: token } = process.env
  if (!APP_KEY || req.headers['x-app-key'] !== APP_KEY) return res.status(401).json({ error: 'Wrong or missing app key' })
  if (!page || !token) return res.status(503).json({ error: 'Meta page is not configured on the server' })
  const auth = { Authorization: 'Bearer ' + token }
  if (req.method === 'POST') {
    const r = await fetch(`${G}/${page}/messages`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ recipient: { id: req.body.to }, messaging_type: 'RESPONSE', message: { text: req.body.text } }) })
    return res.status(r.status).json(await r.json())
  }
  const out = [], errors = []
  for (const [platform, channel] of [['messenger', 'Facebook'], ['instagram', 'Instagram']]) {
    const r = await fetch(`${G}/${page}/conversations?platform=${platform}&fields=participants,messages.limit(20){message,from,created_time}`, { headers: auth })
    const d = await r.json()
    if (d.error) { errors.push(channel + ': ' + d.error.message); continue }
    for (const c of d.data) {
      const msgs = c.messages?.data ?? []
      // the other person is whoever is not this page (or its Instagram account)
      const them = c.participants?.data.find((p) => p.id !== page && !(platform === 'instagram' && p.id === process.env.META_IG_ID))
      if (!them) continue
      for (const m of msgs) if (m.message) out.push({ id: m.id, thread: them.id, name: them.username || them.name, channel, mine: m.from.id !== them.id, text: m.message, at: Date.parse(m.created_time) })
    }
  }
  res.json({ messages: out, errors })
}
