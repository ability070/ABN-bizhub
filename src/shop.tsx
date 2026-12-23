import { useState, type CSSProperties } from 'react'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Biz, Product, isLive, naira, uid, useStore } from './store'
import { Field, Paystack } from './ui'
import { waNumber } from './extra'
import './shop.css'
import { Bubbles, Composer } from './inbox'
import { send } from './chat'
export default function Shop() {
  const { slug = '' } = useParams()
  const biz = useStore((s) => s.accounts[slug])
  if (!biz) return <main className="wrap"><h1>Store not found.</h1></main>
  const closed = <><h2>This store is unavailable right now.</h2><p>Please check back later.</p></>
  const pro = biz.sub?.plan === 'professional'
  return <div className="store" style={{ '--accent': pro ? biz.accent : '#12A15E' } as CSSProperties}>
    {pro && biz.banner && <div className="banner">{biz.banner}</div>}
    <header className="cover"><Link to={'/s/' + slug}>{biz.logo ? <img className="logo" src={biz.logo} alt="" /> : <span className="logo">{biz.name[0]}</span>}<h1>{biz.name}</h1></Link>
      {biz.whatsapp && <a className="chip" href={'https://wa.me/' + waNumber(biz.whatsapp)}>Chat on WhatsApp</a>}</header>
    <main className="wrap"><Routes>
      <Route index element={isLive(biz) ? <List biz={biz} /> : closed} />
      <Route path="p/:id" element={isLive(biz) ? <Detail biz={biz} /> : closed} />
      <Route path="order/:ref" element={<Receipt biz={biz} />} />
    </Routes><footer>Payments secured by Paystack{!pro && ' · Powered by ABN BizHub'}</footer></main>{isLive(biz) && <ShopChat key={slug} biz={biz} />}</div>
}
function ShopChat({ biz }: { biz: Biz }) {
  const k = 'abn-chat-' + biz.slug
  const [open, setOpen] = useState(false), [me, setMe] = useState<{ id: string; name: string } | null>(() => JSON.parse(localStorage.getItem(k) ?? 'null')), [name, setName] = useState('')
  return <>{open && <div className="card shopchat" role="dialog" aria-label={'Chat with ' + biz.name}><h3>Chat with {biz.name}</h3>
    {me ? <><Bubbles list={(biz.messages ?? []).filter((m) => m.thread === me.id)} mine={(m) => m.from === 'customer'} /><Composer onSend={(t) => send(biz.slug, me.id, 'customer', t, { name: me.name })} /></>
      : <form onSubmit={(e) => { e.preventDefault(); const c = { id: 'web-' + uid(), name }; localStorage.setItem(k, JSON.stringify(c)); setMe(c) }}><Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn primary">Start chat</button></form>}</div>}
    <button className="btn primary fab" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close chat' : 'Chat with us'}</button></>
}
const Pic = ({ p }: { p: Product }) => p.images?.[0] ? <img className="pic" src={p.images[0]} alt={p.name} /> : <span className="pic" aria-hidden>{p.name[0]}</span>
function List({ biz }: { biz: Biz }) {
  const [q, setQ] = useState(''), [sort, setSort] = useState('')
  const list = biz.products.filter((p) => p.published && p.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0)
  return <><div className="row"><input style={{ flex: 1, minWidth: 180 }} type="search" aria-label="Search products" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
    <select className="btn" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
    {!list.length && <p>No products found.</p>}
    <div className="products">{list.map((p) => <Link className="item" key={p.id} to={'p/' + p.id}><Pic p={p} /><span className="info"><strong>{p.name}</strong><span className="money">{naira(p.price)}</span><span className="cta">{p.stock < 1 ? 'Sold out' : 'View and buy'}</span></span></Link>)}</div></>
}
function Detail({ biz }: { biz: Biz }) {
  const { id } = useParams(), go = useNavigate(), patch = useStore((s) => s.patch)
  const p = biz.products.find((x) => x.id === id && x.published)
  const [f, setF] = useState({ name: '', phone: '', email: '' }), [qty, setQty] = useState(1), [paying, setPaying] = useState(false), [shot, setShot] = useState(0)
  if (!p) return <p>That product is no longer available.</p>
  function paid() {
    const ref = 'ABN-' + uid()
    patch(biz.slug, (b) => ({ orders: [{ ref, buyer: f.name, phone: f.phone, item: p!.name, qty, total: p!.price * qty, status: 'paid', at: Date.now() }, ...b.orders], products: b.products.map((x) => x.id === p!.id ? { ...x, stock: x.stock - qty } : x) }))
    go(`/s/${biz.slug}/order/${ref}`)
  }
  return <div className="detail"><div>{p.images?.[shot] ? <img className="pic" src={p.images[shot]} alt={p.name} /> : <Pic p={p} />}
    <div className="thumbs">{(p.images?.length ?? 0) > 1 && p.images!.map((src, i) => <button key={i} className="btn" style={{ padding: 0 }} aria-label={'Photo ' + (i + 1)} onClick={() => setShot(i)}><img src={src} alt="" /></button>)}</div></div>
    <div><h2>{p.name}</h2><p className="big">{naira(p.price)}</p><p>{p.description}</p>
    {p.stock < 1 ? <p>Sold out.</p> : <form onSubmit={(e) => { e.preventDefault(); setPaying(true) }}>
      <Field label="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <Field label="Phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
      <Field label="Email (optional)" type="email" required={false} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <Field label="Quantity" type="number" min={1} max={p.stock} value={qty} onChange={(e) => setQty(+e.target.value)} />
      <button className="btn buy">Buy for {naira(p.price * qty)}</button></form>}
    {paying && <Paystack amount={p.price * qty} onClose={() => setPaying(false)} onPaid={paid} />}</div></div>
}
function Receipt({ biz }: { biz: Biz }) {
  const { ref } = useParams(), o = biz.orders.find((x) => x.ref === ref)
  return o ? <div className="card" style={{ margin: '24px 0' }}><h2>{o.status === 'paid' ? 'Payment received' : 'Order refunded'}</h2><p>{o.qty} × {o.item}</p><p className="big">{naira(o.total)}</p><p className="ref">{o.ref}</p><Link to={'/s/' + biz.slug}>Continue shopping</Link></div> : <p>We could not find that order.</p>
}
