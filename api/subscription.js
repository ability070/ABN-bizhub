import { DAY, PRICES, auth, db, grant } from './_lib.js'
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  let uid, verified
  try { ({ uid, email_verified: verified } = await auth.verifyIdToken((req.headers.authorization || '').replace('Bearer ', ''))) } catch { return res.status(401).json({ error: 'Please log in again' }) }
  const { action, plan, reference, target } = req.body
  try {
    let id = uid
    if (action === 'trial') {
      if (!verified) throw new Error('Confirm your email first')
      if (!PRICES[plan]) throw new Error('Unknown plan')
      const ref = db.doc('subscriptions/' + uid)
      await db.runTransaction(async (t) => {
        const old = (await t.get(ref)).data()
        if (old?.plan) throw new Error('This account has already had its free trial')
        t.set(ref, { plan, status: 'trialing', endsAt: Date.now() + 7 * DAY }, { merge: true })
      })
    } else if (action === 'verify') await grant(reference, uid)
    else {
      if (!(await db.doc('admins/' + uid).get()).exists) return res.status(403).json({ error: 'Admins only' })
      id = target
      const ref = db.doc('subscriptions/' + id), old = (await ref.get()).data()
      if (action === 'suspend' || action === 'unsuspend') await ref.set({ suspended: action === 'suspend' }, { merge: true })
      else if (action === 'extend' && old?.plan) await ref.set({ endsAt: Math.max(Date.now(), old.endsAt) + 7 * DAY }, { merge: true })
      else throw new Error('Nothing to change')
    }
    res.json((await db.doc('subscriptions/' + id).get()).data())
  } catch (e) { console.error('subscription', action, e.message); res.status(400).json({ error: e.message }) }
}
