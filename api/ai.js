export default async function handler(req, res) {
  const { APP_KEY, ANTHROPIC_API_KEY } = process.env
  if (req.method !== 'POST' || !APP_KEY || req.headers['x-app-key'] !== APP_KEY) return res.status(401).end()
  const { system, history } = req.body
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 1000, system, messages: [{ role: 'user', content: 'Chat so far:\n' + history + '\n\nWrite only the next reply.' }] }) })
  const data = await r.json()
  res.status(r.status).json({ text: data.content?.find((c) => c.type === 'text')?.text ?? '' })
}
