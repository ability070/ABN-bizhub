import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
if (!getApps().length) initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
export const db = getFirestore(), auth = getAuth()
export const PRICES = { starter: 500000, professional: 1000000 } // kobo: keep the same as src/store.ts
export const DAY = 864e5
/** Activates a plan only if Paystack confirms the payment. Each reference counts once. */
export async function grant(reference, expectedUid) {
  const r = await fetch('https://api.paystack.co/transaction/verify/' + encodeURIComponent(reference), { headers: { Authorization: 'Bearer ' + process.env.PAYSTACK_SECRET_KEY } })
  const { data } = await r.json()
  const { uid, plan } = data?.metadata ?? {}
  if (data?.status !== 'success' || data.currency !== 'NGN' || !uid || data.amount !== PRICES[plan] || (expectedUid && uid !== expectedUid)) throw new Error('Payment could not be verified')
  const subRef = db.doc('subscriptions/' + uid), payRef = db.doc('payments/' + data.reference)
  await db.runTransaction(async (t) => {
    const [paid, sub] = await Promise.all([t.get(payRef), t.get(subRef)])
    if (paid.exists) return
    const old = sub.data(), from = Math.max(Date.now(), old?.status === 'active' ? old.endsAt : 0)
    t.set(subRef, { plan, status: 'active', endsAt: from + 30 * DAY }, { merge: true })
    t.set(payRef, { ref: data.reference, uid, plan, amount: data.amount, at: Date.now() })
  })
}
