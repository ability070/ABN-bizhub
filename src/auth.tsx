import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Biz, DAY, PLANS, PlanId, blank, naira, uid, useStore } from './store'
import { Cart } from './cart'
import { Field, Paystack } from './ui'
import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { auth, billing, isAdmin, loadBiz, slugTaken } from './firebase'
export function Login({ register }: { register?: boolean }) {
  const { accounts, set } = useStore(), go = useNavigate()
  const [f, setF] = useState({ email: '', password: '', name: '' }), [err, setErr] = useState(''), [show, setShow] = useState(false)
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const found = Object.values(accounts).find((a) => a.email === f.email.toLowerCase())
    if (auth && !register) {
      try {
        const { user } = await signInWithEmailAndPassword(auth, f.email.trim(), f.password)
        if (await isAdmin(user.uid)) { set({ admin: true }); return go('/admin') }
        if (!(await loadBiz(user.uid))) {
          // the account exists but its business was never saved: create it now
          let slug = (user.email!.split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'store')
          if (await slugTaken(slug)) slug += '-' + Date.now()
          set({ me: slug, accounts: { ...accounts, [slug]: blank(user.email!, '', slug, slug) } })
        }
        go('/app')
      } catch (x) {
        const code = (x as { code?: string }).code ?? 'unknown'
        setErr(code === 'auth/invalid-credential' ? 'Email or password is wrong. Check both and try again.' : `Could not log in (${code}). Please try again.`)
      }
    } else if (register) {
      if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(f.password)) return setErr('Use at least 8 characters with a capital letter, a small letter, a number and a sign such as ! or @.')
      if (found) return setErr('That email already has an account. Log in instead.')
      let slug = f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'store'
      if (accounts[slug] || await slugTaken(slug)) slug += '-' + Date.now()
      if (auth) try { const { user } = await createUserWithEmailAndPassword(auth, f.email.trim(), f.password); sendEmailVerification(user).catch(() => {}) } catch (x) { return setErr((x as { code?: string }).code === 'auth/email-already-in-use' ? 'That email already has an account. Log in instead.' : (x as Error).message) }
      set({ me: slug, accounts: { ...accounts, [slug]: blank(f.email.toLowerCase(), f.password, f.name, slug) } })
      go('/choose-plan')
    } else {
      if (!found || found.password !== f.password) return setErr('Email or password is wrong. Check both and try again.')
      set({ me: found.slug }); go('/app')
    }
  }
  return <main className="auth">
    <div className="hero"><Cart chips={['🛍️ Sell online', '💰 Get paid', '💬 Chat', '📊 Track profit']} /><h2>{register ? 'Your shop opens today.' : 'Welcome back, boss.'}</h2></div>
    <div className="panel"><p><Link to="/">← ABN BizHub</Link></p><h1>{register ? 'Create your account' : 'Log in'}</h1>
    <form onSubmit={submit}>
      {register && <Field label="Business name" value={f.name} onChange={on('name')} />}
      <Field label="Email" type="email" value={f.email} onChange={on('email')} />
      <div className="pw"><Field label="Password" type={show ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} minLength={8} value={f.password} onChange={on('password')} /><button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(!show)}>{show ? '🙈' : '👁️'}</button></div>
      
      {register && <small>At least 8 characters: capital letter, small letter, number and sign.</small>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn cta">{register ? 'Create account' : 'Log in'}</button>
    </form>
    <p>{register ? <Link to="/login">Log in</Link> : <Link to="/register">Create an account</Link>}</p>
    {!register && <p><Link to="/forgot-password">Forgot password?</Link></p>}
  </div>
  </main>
}
export function ChoosePlan({ biz }: { biz: Biz }) {
  const patch = useStore((s) => s.patch), go = useNavigate()
  const [paying, setPaying] = useState<PlanId | null>(null), [yearly, setYearly] = useState(false), reset = useStore((s) => s.reset)
  const price = (id: PlanId) => PLANS[id].price * (yearly ? 10 : 1)
  const ended = !!biz.sub && biz.sub.endsAt <= Date.now()
  const [problem, setProblem] = useState('')
  const pending = 'abn-pay-' + biz.slug // a paid reference is kept until the plan is active
  async function change(body: { action: string; plan?: PlanId; reference?: string }) {
    setPaying(null); setProblem(body.action === 'verify' ? 'Confirming your payment. Please do not pay again.' : 'Please wait')
    if (body.reference) localStorage.setItem(pending, body.reference)
    for (let attempt = 1; ; attempt++) {
      try { await billing(biz.slug, body); if (body.reference) localStorage.removeItem(pending); return go('/app') }
      catch (x) {
        const message = (x as Error).message
        const connection = x instanceof TypeError || message === 'The payment server is not running'
        if (body.action === 'verify' && connection && attempt < 4) { await new Promise((r) => setTimeout(r, attempt * 3000)); continue }
        return setProblem(message + (body.reference ? `. Do not pay again. We saved your reference (${body.reference}) and will retry when you refresh this page.` : ''))
      }
    }
  }
  useEffect(() => { const reference = localStorage.getItem(pending); if (reference) change({ action: 'verify', reference }) }, [])

  const perks: Record<PlanId, string[]> = { starter: ['Up to 25 products', 'Your own online store', 'Orders and customer chat', 'Dashboard and expenses'], professional: ['Unlimited products', 'AI replies to customers', 'Sales and profit reports', 'CSV export, store banner and 6 colours'] }
  return <main className="wrap plans">
    <h1>{biz.suspended ? 'Your account is suspended' : ended ? 'Your time is up. Pay to continue.' : 'Choose your plan'}</h1>
    <p className="sub">{biz.suspended ? 'Please contact ABN BizHub support.' : ended ? 'Your products and orders are safe and waiting for you.' : 'Start free for 7 days, or pay now.'}</p>
    <p role="status">{problem}</p>
    <div className="switch" role="group" aria-label="Billing period"><button aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button><button aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly, 2 months free</button></div>
    <div className="tiers">{(Object.keys(PLANS) as PlanId[]).map((id) => <div className={id === 'professional' ? 'card tier best' : 'card tier'} key={id}>
      {id === 'professional' && <span className="ribbon">Most popular</span>}<h2>{PLANS[id].name}</h2>
      <p className="cost">{naira(price(id))}<small> / {yearly ? 'year' : 'month'}</small></p>
      <ul>{perks[id].map((x) => <li key={x}>{x}</li>)}</ul>
      <button className="btn cta" disabled={biz.suspended} onClick={() => setPaying(id)}>{biz.sub ? 'Pay now' : 'Pay now, skip trial'}</button>
      {!biz.sub && <button className="btn" onClick={() => change({ action: 'trial', plan: id })}>Start 7-day free trial</button>}
    </div>)}</div>
    <details className="card"><summary>Already paid but still locked?</summary><form className="row" onSubmit={(e) => { e.preventDefault(); const reference = String(new FormData(e.currentTarget).get('reference')).trim(); if (reference) change({ action: 'verify', reference }) }}><input name="reference" aria-label="Paystack reference" placeholder="Enter your Paystack reference" style={{ flex: 1 }} /><button className="btn">Activate my payment</button></form></details>
    <p className="sub"><button className="btn" onClick={reset}>Log out</button></p>
    {paying && <Paystack amount={price(paying)} onClose={() => setPaying(null)} meta={{ uid: auth!.currentUser!.uid, plan: paying, period: yearly ? 'yearly' : 'monthly' }} onPaid={(reference) => change({ action: 'verify', reference })} />}
  </main>
}

export function Forgot() {
  const [sent, setSent] = useState(false)
  return <main className="wrap" style={{ maxWidth: 440 }}><h1>Reset your password</h1>
    {sent ? <p role="status">If that email has an account, a reset link is on its way.</p> : <form onSubmit={(e) => { e.preventDefault(); if (auth) sendPasswordResetEmail(auth, new FormData(e.currentTarget).get('email') as string).catch(() => {}); setSent(true) }}><Field label="Email" name="email" type="email" /><button className="btn primary">Send reset link</button></form>}
    <Link to="/login">Back to log in</Link></main>
}
