import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
if (!getApps().length) initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
export const db = getFirestore(), auth = getAuth()
export const PRICES = { starter: 500000, professional: 1000000 } // kobo: keep the same as src/store.ts
export const DAY = 864e5
const YEAR_MONTHS = 10 // a year costs 10 months: keep the same as src/auth.tsx
/** Activates a plan only if Paystack confirms the payment. Each reference counts once. */
export async function grant(reference, expectedUid) {
  const key = (process.env.PAYSTACK_SECRET_KEY || '').trim()
  if (!key) throw new Error('Server is missing PAYSTACK_SECRET_KEY')
  const r = await fetch('https://api.paystack.co/transaction/verify/' + encodeURIComponent(String(reference).trim()), { headers: { Authorization: 'Bearer ' + key } })
  const body = await r.json()
  const data = body.data
  if (!r.ok || !data) throw new Error('Paystack refused the check: ' + (body.message || r.status))
  const meta = typeof data.metadata === 'string' ? JSON.parse(data.metadata || '{}') : data.metadata ?? {}
  const { uid, plan } = meta
  const yearly = meta.period === 'yearly'
  // requested_amount is the price asked for; amount can also include fees paid by the customer
  const price = Number(data.requested_amount ?? data.amount)
  if (data.status !== 'success') throw new Error('Paystack says this payment is ' + data.status)
  if (!uid || !PRICES[plan]) throw new Error('This payment has no account or plan attached')
  if (data.currency !== 'NGN' || price !== PRICES[plan] * (yearly ? YEAR_MONTHS : 1)) throw new Error(`Amount does not match the plan (${data.currency} ${price / 100})`)
  if (expectedUid && uid !== expectedUid) throw new Error('This payment belongs to another account')
  const subRef = db.doc('subscriptions/' + uid), payRef = db.doc('payments/' + data.reference)
  await db.runTransaction(async (t) => {
    const [paid, sub] = await Promise.all([t.get(payRef), t.get(subRef)])
    if (paid.exists) return
    const old = sub.data(), from = Math.max(Date.now(), old?.endsAt ?? 0) // unused days are kept
    t.set(subRef, { plan, status: 'active', endsAt: from + (yearly ? 365 : 30) * DAY }, { merge: true })
    t.set(payRef, { ref: data.reference, uid, plan, amount: data.amount, at: Date.now() })
  })
}
