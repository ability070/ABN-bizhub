import { createHmac, timingSafeEqual } from 'node:crypto'
import { grant } from './_lib.js'
// Verifies Paystack-Signature (t=...,v1=keyid:hex) using the whsec_ webhook signing secret.
export async function POST(request) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET
  if (!secret) return new Response('not configured', { status: 500 })
  const raw = await request.text()
  const parts = (request.headers.get('paystack-signature') || '').split(',').map((p) => p.trim())
  const t = parts.find((p) => p.startsWith('t='))?.slice(2)
  const expected = createHmac('sha512', secret).update(t + '.' + raw).digest()
  const fresh = /^\d+$/.test(t ?? '') && Math.abs(Date.now() / 1000 - Number(t)) <= 300
  const match = parts.some((p) => {
    const hex = p.startsWith('v1=') ? p.slice(p.indexOf(':') + 1) : ''
    return /^[0-9a-f]{128}$/.test(hex) && timingSafeEqual(expected, Buffer.from(hex, 'hex'))
  })
  if (!fresh || !match) return new Response('bad signature', { status: 401 })
  const { event, data } = JSON.parse(raw)
  if (event === 'charge.success') try { await grant(data.reference) } catch { return new Response('retry', { status: 500 }) }
  return new Response('ok')
}
