import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Biz, DAY, PLANS, isLive, naira, useStore } from './store'
import { AdminInbox, Train, unread } from './inbox'
import { Broadcast } from './notices'
import { Field } from './ui'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth, isAdmin } from './firebase'
const status = (b: Biz) => b.suspended ? 'suspended' : !b.sub ? 'no plan' : isLive(b) ? b.sub.status : 'expired'
export function AdminLogin() {
  const set = useStore((s) => s.set), go = useNavigate()
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(false)
  return <main className="wrap" style={{ maxWidth: 440 }}><h1>Admin log in</h1>
    <form onSubmit={async (e) => { e.preventDefault()
      if (auth) { try { const { user } = await signInWithEmailAndPassword(auth, email, pw); if (await isAdmin(user.uid)) { set({ admin: true }); go('/admin') } else { await signOut(auth); setErr(true) } } catch { setErr(true) } return }
      if (email === 'admin@abnbizhub.demo' && pw === 'Admin@1234') { set({ admin: true }); go('/admin') } else setErr(true) }}>
      <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label="Password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
      {err && <p className="err" role="alert">Email or password is wrong.</p>}
      <button className="btn primary">Log in</button></form><p>Demo: admin@abnbizhub.demo / Admin@1234</p></main>
}
export function AdminPage({ page }: { page: 'inbox' | 'updates' | 'training' | 'payments' }) {
  const { admin, adminAI, paystackKey, set } = useStore()
  if (!admin) return <Navigate to="/admin/login" />
  return <main className="wrap"><Link to="/admin">Back to admin</Link>
    {page === 'inbox' ? <><h1>Inbox</h1><AdminInbox /></> : page === 'payments' ? <div className="card"><h2>Paystack public key</h2><Field label="Key starting pk_ (for subscription payments)" required={false} value={paystackKey ?? ''} onChange={(e) => set({ paystackKey: e.target.value.startsWith('sk_') ? '' : e.target.value.trim() })} /><p>Saved in this browser only. For all businesses, set VITE_PAYSTACK_PK on your host. Never enter a secret (sk_) key.</p></div> : page === 'updates' ? <Broadcast /> : <Train value={adminAI} save={(t) => set({ adminAI: t })} />}</main>
}
export default function Admin() {
  const { admin, accounts, patch, set } = useStore(), { id } = useParams()
  const [q, setQ] = useState('')
  if (!admin) return <Navigate to="/admin/login" />
  const all = Object.values(accounts)
  const pays = all.flatMap((b) => b.payments.map((p) => ({ ...p, name: b.name }))).sort((a, b) => b.at - a.at)
  const count = (s: string) => all.filter((b) => status(b) === s).length
  const stats = [['Businesses', all.length], ['Active', count('active')], ['Trialing', count('trialing')], ['Expired', count('expired')], ['Total revenue', naira(pays.reduce((n, p) => n + p.amount, 0))], ['MRR', naira(all.reduce((n, b) => n + (status(b) === 'active' ? PLANS[b.sub!.plan].price : 0), 0))]]
  const months = pays.reduce<Record<string, number>>((m, p) => { const k = new Date(p.at).toISOString().slice(0, 7); m[k] = (m[k] ?? 0) + p.amount; return m }, {})
  const rows = id ? all.filter((b) => b.slug === id) : all.filter((b) => (b.name + status(b) + (b.sub?.plan ?? '')).toLowerCase().includes(q.toLowerCase()))
  return <main className="wrap"><div className="row"><h1>Admin</h1><button className="btn" onClick={() => set({ admin: false })}>Log out</button></div>
    <nav className="row"><Link className="btn" to="/admin/inbox">Inbox ({all.reduce((n, b) => n + unread(b, true), 0)} unread)</Link><Link className="btn" to="/admin/updates">Send updates</Link><Link className="btn" to="/admin/training">AI training</Link><Link className="btn" to="/admin/payments">Paystack key</Link></nav>
    {id ? <Link to="/admin">All businesses</Link> : <>
      <div className="grid">{stats.map(([k, v]) => <div className="card" key={k}>{k}<div className="big">{v}</div></div>)}</div>
      <div className="grid"><div className="card"><h2>Revenue by month</h2>{Object.entries(months).sort().map(([m, v]) => <div key={m}>{m} <span className="money">{naira(v)}</span><div style={{ height: 8, background: 'var(--g-500)', width: `${(v / Math.max(...Object.values(months))) * 100}%` }} /></div>)}</div>
        <div className="card"><h2>Plan split</h2>{(['starter', 'professional'] as const).map((p) => <p key={p}>{PLANS[p].name}: {all.filter((b) => b.sub?.plan === p).length}</p>)}</div>
        <div className="card"><h2>Recent payments</h2>{pays.slice(0, 5).map((p) => <p key={p.ref}>{p.name} <span className="money">{naira(p.amount)}</span></p>)}</div></div>
      <Field label="Search by name, status or plan" required={false} value={q} onChange={(e) => setQ(e.target.value)} /></>}
    {!rows.length && <p>No business matches.</p>}
    {rows.map((b) => <div className="card row" key={b.slug}><Link to={'/admin/businesses/' + b.slug}>{b.name}</Link><span>{b.sub ? PLANS[b.sub.plan].name : ''} {status(b)}</span>
      {id && <span>{b.email}, {b.products.length} products, {b.orders.length} orders</span>}
      <button className="btn" onClick={() => confirm(`${b.suspended ? 'Reactivate' : 'Suspend'} ${b.name}?`) && patch(b.slug, () => ({ suspended: !b.suspended }))}>{b.suspended ? 'Reactivate' : 'Suspend'}</button>
      {b.sub?.status === 'trialing' && <button className="btn" onClick={() => patch(b.slug, () => ({ sub: { ...b.sub!, endsAt: Math.max(Date.now(), b.sub!.endsAt) + 7 * DAY } }))}>Extend trial 7 days</button>}</div>)}
  </main>
}
