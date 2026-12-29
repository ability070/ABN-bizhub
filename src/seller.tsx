import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Biz, DAY, PLANS, isLive, naira, uid, useStore } from './store'
import { InstallButton, Report } from './extra'
import { Inbox, Train, unread } from './inbox'
import { Notices, newNotices } from './notices'
import { Sales, Chart } from './sales'
import { toast, ThemeToggle } from './toast'
import { ProductForm, Expenses, OnlineStore, Settings } from './pages'
export default function Seller({ biz }: { biz: Biz }) {
  const set = useStore((s) => s.set), patch = useStore((s) => s.patch), notices = useStore((s) => s.notices), live = isLive(biz), [menu, setMenu] = useState(false), { pathname } = useLocation(), sub = biz.sub!
  const pro = sub.plan === 'professional'
  const days = Math.max(0, Math.ceil((sub.endsAt - Date.now()) / DAY))
  const locked = biz.suspended ? <div className="card"><h2>This account is suspended</h2></div> : <div className="card"><h2>{sub.status === 'trialing' ? 'Your 7-day trial has ended' : 'Your plan has expired'}</h2><Link to="/choose-plan">Pay {naira(PLANS[sub.plan].price)} now</Link></div>
  useEffect(() => setMenu(false), [pathname])
  return <div className="shell">
    <header className="row"><button className="btn burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? '×' : '☰'}</button><strong>{biz.name}</strong><InstallButton /><ThemeToggle /><span className="money pill">{live ? `${days} days left` : 'Locked'}</span><button className="btn" onClick={() => set({ me: null })}>Log out</button></header>
    <nav className={menu ? 'side open' : 'side'}>{['dashboard', 'inbox', 'notifications', 'ai training', 'products', 'sales', 'expenses', 'store', 'subscription', 'settings'].filter((p) => pro || p !== 'ai training').map((p) => <NavLink key={p} className="btn" style={({ isActive }) => ({ display: 'grid', placeItems: 'center', textTransform: 'capitalize', borderColor: isActive ? 'var(--g-500)' : undefined })} to={'/app/' + p.replace(' ', '-')}>{p === 'store' ? 'Online Store' : p}{p === 'inbox' && unread(biz) ? ` (${unread(biz)})` : ''}{p === 'notifications' && newNotices(biz, notices) ? ` (${newNotices(biz, notices)})` : ''}</NavLink>)}</nav>
    {live && days <= 3 && <div className="card" role="alert" style={{ borderColor: '#F59E0B' }}><strong>Your {sub.status === 'trialing' ? 'free trial' : 'plan'} ends in {days} {days === 1 ? 'day' : 'days'}</strong>, on {new Date(sub.endsAt).toLocaleDateString('en-NG')}. <Link to="/choose-plan">Pay now to stay open</Link></div>}
    {!biz.bank?.account && <p className="card err" role="alert">Customers cannot pay you yet. <Link to="/app/store">Add your bank details</Link></p>}
      <Routes>
      <Route path="inbox" element={<Inbox biz={biz} />} />
      <Route path="notifications" element={<Notices biz={biz} />} />
      <Route path="ai-training" element={pro ? <Train biz={biz} value={biz.ai ?? { style: '', pairs: [], auto: true }} save={(ai) => patch(biz.slug, () => ({ ai }))} /> : <Navigate to="/app/subscription" replace />} />
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<Dashboard biz={biz} />} />
      <Route path="products" element={live ? <Products biz={biz} /> : locked} />
      <Route path="products/new" element={live ? <ProductForm biz={biz} /> : locked} />
      <Route path="products/:id/edit" element={live ? <ProductForm biz={biz} /> : locked} />
      <Route path="expenses" element={live ? <Expenses biz={biz} /> : locked} />
      <Route path="store" element={live ? <OnlineStore biz={biz} /> : locked} />
      <Route path="settings" element={<Settings biz={biz} />} />
      <Route path="sales" element={live ? <Sales biz={biz} /> : locked} />
      <Route path="subscription" element={<div className="card"><h2>{PLANS[sub.plan].name}, {live ? sub.status : 'expired'}</h2><p>Ends {new Date(sub.endsAt).toLocaleString('en-NG')}</p><Link to="/choose-plan">Renew or change plan</Link>{biz.payments.map((x) => <p key={x.ref} className="money">{new Date(x.at).toLocaleDateString('en-NG')}, {PLANS[x.plan].name}, {naira(x.amount)}</p>)}</div>} />
    </Routes>
  </div>
}
function Dashboard({ biz }: { biz: Biz }) {
  const paid = biz.orders.filter((o) => o.status === 'paid' && o.at > Date.now() - 30 * DAY)
  const low = biz.products.filter((p) => p.stock <= 3)
  return <>{!isLive(biz) && <p className="err" role="alert">Your store is paused. <Link to="/choose-plan">Pay to reopen it.</Link></p>}
    <div className="grid">{[['Revenue, 30 days', naira(paid.reduce((n, o) => n + o.total, 0))], ['Orders', paid.length], ['Expenses', naira(biz.expenses.reduce((n, e) => n + (Date.parse(e.date) > Date.now() - 30 * DAY ? e.amount : 0), 0))], ['Net profit', naira(paid.reduce((n, o) => n + o.total, 0) - biz.expenses.reduce((n, e) => n + (Date.parse(e.date) > Date.now() - 30 * DAY ? e.amount : 0), 0))]].map(([k, v]) => <div className="card" key={k}>{k}<div className="big">{v}</div></div>)}</div>
    <Chart biz={biz} />
    <Report biz={biz} />
    <div className="card"><h2>Low stock</h2>{low.length ? low.map((p) => <p key={p.id}>{p.name}: {p.stock} left</p>) : <p>Everything is well stocked.</p>}</div>
    <p><Link to={'/s/' + biz.slug} target="_blank">Open your store: /s/{biz.slug}</Link></p></>
}
function Products({ biz }: { biz: Biz }) {
  const patch = useStore((s) => s.patch)
  const save = (products: Biz['products']) => patch(biz.slug, () => ({ products }))
  return <>
    <p><Link to="new">Add product</Link></p>
    {!biz.products.length && <p>No products yet. Add your first one.</p>}
    <div className="grid">{biz.products.map((p) => <div className="card" key={p.id}>{p.images?.[0] && <img src={p.images[0]} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }} />}<h3>{p.name}</h3><p className="money">{naira(p.price)}, {p.stock} in stock</p><div className="row">
      <Link to={p.id + '/edit'}>Edit</Link>
      <button className="btn" onClick={() => save(biz.products.map((x) => x.id === p.id ? { ...x, published: !x.published } : x))}>{p.published ? 'Unpublish' : 'Publish'}</button>
      <button className="btn" onClick={() => { save(biz.products.filter((x) => x.id !== p.id)); toast(p.name + ' deleted', () => patch(biz.slug, (b) => ({ products: [...b.products, p] }))) }}>Delete</button></div></div>)}</div>
  </>
}
