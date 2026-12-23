import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Biz, DAY, PLANS, PlanId, blank, naira, uid, useStore } from './store'
import { Field, Paystack } from './ui'
export function Login({ register }: { register?: boolean }) {
  const { accounts, set } = useStore(), go = useNavigate()
  const [f, setF] = useState({ email: '', password: '', name: '' }), [err, setErr] = useState('')
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const found = Object.values(accounts).find((a) => a.email === f.email.toLowerCase())
    if (register) {
      if (found) return setErr('That email already has an account. Log in instead.')
      let slug = f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'store'
      if (accounts[slug]) slug += '-' + Date.now()
      set({ me: slug, accounts: { ...accounts, [slug]: blank(f.email.toLowerCase(), f.password, f.name, slug) } })
      go('/choose-plan')
    } else {
      if (!found || found.password !== f.password) return setErr('Email or password is wrong. Check both and try again.')
      set({ me: found.slug }); go('/app')
    }
  }
  return <main className="wrap" style={{ maxWidth: 440 }}><h1>{register ? 'Create your account' : 'Log in'}</h1>
    <form onSubmit={submit}>
      {register && <Field label="Business name" value={f.name} onChange={on('name')} />}
      <Field label="Email" type="email" value={f.email} onChange={on('email')} />
      <Field label="Password" type="password" minLength={8} value={f.password} onChange={on('password')} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn primary">{register ? 'Create account' : 'Log in'}</button>
    </form>
    <p>{register ? <Link to="/login">Log in</Link> : <Link to="/register">Create an account</Link>}</p>
    {!register && <p><Link to="/forgot-password">Forgot password?</Link></p>}
    {!register && <p>Demo: ability@abnbizhub.demo / Demo@1234</p>}
  </main>
}
export function ChoosePlan({ biz }: { biz: Biz }) {
  const patch = useStore((s) => s.patch), go = useNavigate()
  const [paying, setPaying] = useState<PlanId | null>(null)
  const start = (plan: PlanId, status: 'trialing' | 'active') => {
    patch(biz.slug, (b) => ({ payments: status === 'active' ? [{ ref: 'SUB-' + uid(), plan, amount: PLANS[plan].price, at: Date.now() }, ...b.payments] : b.payments, sub: { plan, status, endsAt: status === 'trialing' ? Date.now() + 7 * DAY : Math.max(Date.now(), biz.sub?.status === 'active' ? biz.sub.endsAt : 0) + 30 * DAY } }))
    go('/app')
  }
  return <main className="wrap"><h1>Choose your plan</h1><div className="grid">
    {(Object.keys(PLANS) as PlanId[]).map((id) => <div className="card" key={id}><h2>{PLANS[id].name}</h2><p className="big">{naira(PLANS[id].price)}</p><p>{id === 'professional' ? 'Unlimited products, sales and profit reports, CSV export, store banner and 6 colours' : 'Up to 25 products, dashboard, expenses and your own store'}</p>
      <div className="row">
        {!biz.sub && <button className="btn primary" onClick={() => start(id, 'trialing')}>Start 7-day free trial</button>}
        <button className={id === 'professional' ? 'btn pro' : 'btn'} onClick={() => setPaying(id)}>{biz.sub ? 'Pay now' : 'Pay now, skip trial'}</button>
      </div></div>)}
  </div>
    {paying && <Paystack amount={PLANS[paying].price} onClose={() => setPaying(null)} onPaid={() => start(paying, 'active')} />}
  </main>
}
export function Forgot() {
  const [sent, setSent] = useState(false)
  return <main className="wrap" style={{ maxWidth: 440 }}><h1>Reset your password</h1>
    {sent ? <p role="status">Demo mode sends no email. Use Reset demo to restore the demo password.</p> : <form onSubmit={(e) => { e.preventDefault(); setSent(true) }}><Field label="Email" type="email" /><button className="btn primary">Send reset link</button></form>}
    <Link to="/login">Back to log in</Link></main>
}
