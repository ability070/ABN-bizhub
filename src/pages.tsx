import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Biz, naira, uid, useStore } from './store'
import { Field } from './ui'
import { ImageInput } from './extra'
import { toast } from './toast'
type P = { biz: Biz }
export function ProductForm({ biz }: P) {
  const { id } = useParams(), go = useNavigate(), patch = useStore((s) => s.patch)
  const old = biz.products.find((p) => p.id === id)
  const [f, setF] = useState({ name: old?.name ?? '', price: old ? String(old.price / 100) : '', cost: old ? String(old.cost / 100) : '', stock: String(old?.stock ?? ''), description: old?.description ?? '' })
  const [imgs, setImgs] = useState(old?.images ?? [])
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  if (!old && biz.sub!.plan === 'starter' && biz.products.length >= 25) return <p>Starter allows 25 products. <Link to="/choose-plan">Upgrade to add more.</Link></p>
  return <form className="card" onSubmit={(e) => {
    e.preventDefault()
    const p = { id: old?.id ?? uid(), published: old?.published ?? false, name: f.name, description: f.description, price: Math.round(+f.price * 100), cost: Math.round(+f.cost * 100), stock: +f.stock, images: imgs }
    patch(biz.slug, (b) => ({ products: old ? b.products.map((x) => x.id === p.id ? p : x) : [...b.products, p] })); go('/app/products')
  }}><h2>{old ? 'Edit product' : 'New product'}</h2>
    <Field label="Name" value={f.name} onChange={on('name')} />
    <Field label="Price (₦)" type="number" min="1" step="0.01" value={f.price} onChange={on('price')} />
    <Field label="Cost price (₦)" type="number" min="0" step="0.01" value={f.cost} onChange={on('cost')} />
    <Field label="Stock" type="number" min="0" value={f.stock} onChange={on('stock')} />
    <Field label="Description" required={false} value={f.description} onChange={on('description')} />
    <ImageInput label="Add photos (up to 4)" size={700} multiple onAdd={(u) => setImgs((x) => [...x, ...u].slice(0, 4))} />
    <div className="row">{imgs.map((src, i) => <button type="button" className="btn" key={i} onClick={() => setImgs(imgs.filter((_, j) => j !== i))}><img src={src} alt="" width={40} height={40} /> Remove</button>)}</div>
    <button className="btn primary">Save product</button></form>
}
const CATS = ['Stock', 'Rent', 'Utilities', 'Transport', 'Marketing', 'Salaries', 'Other']
export function Expenses({ biz }: P) {
  const patch = useStore((s) => s.patch)
  const empty = { id: '', category: 'Stock', amount: 0, note: '', date: new Date().toISOString().slice(0, 10) }
  const [f, setF] = useState(empty), [month, setMonth] = useState(empty.date.slice(0, 7))
  const list = biz.expenses.filter((e) => e.date.startsWith(month))
  return <>
    <form className="card grid" onSubmit={(e) => { e.preventDefault(); patch(biz.slug, (b) => ({ expenses: f.id ? b.expenses.map((x) => x.id === f.id ? f : x) : [...b.expenses, { ...f, id: uid() }] })); setF(empty) }}>
      <label>Category<br /><select className="btn" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
      <Field label="Amount (₦)" type="number" min="1" step="0.01" value={f.amount / 100 || ''} onChange={(e) => setF({ ...f, amount: Math.round(+e.target.value * 100) })} />
      <Field label="Note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <Field label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
      <button className="btn primary">{f.id ? 'Save expense' : 'Add expense'}</button></form>
    <Field label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
    <p className="big">{naira(list.reduce((n, e) => n + e.amount, 0))}</p>
    {!list.length && <p>No expenses this month.</p>}
    {list.map((e) => <div className="row" key={e.id}><span>{e.date}, {e.category}, {e.note}</span><span className="money">{naira(e.amount)}</span><button className="btn" onClick={() => setF(e)}>Edit</button><button className="btn" onClick={() => { patch(biz.slug, (b) => ({ expenses: b.expenses.filter((x) => x.id !== e.id) })); toast('Expense deleted', () => patch(biz.slug, (b) => ({ expenses: [...b.expenses, e] }))) }}>Delete</button></div>)}
  </>
}
function Bank({ biz }: P) {
  const patch = useStore((s) => s.patch), v = biz.bank ?? { bank: '', account: '', holder: '' }
  return <div className="card"><h2>Where customers pay you</h2>{([['bank', 'Bank name'], ['account', 'Account number'], ['holder', 'Account name']] as const).map(([k, l]) => <Field key={k} label={l} value={v[k]} onChange={(e) => patch(biz.slug, () => ({ bank: { ...v, [k]: e.target.value } }))} />)}<p>Add your WhatsApp number in Settings so buyers can text you.</p></div>
}
export function OnlineStore({ biz }: P) {
  const patch = useStore((s) => s.patch), [copied, setCopied] = useState(false)
  const url = location.origin + '/s/' + biz.slug
  const colors = ['#12A15E', '#2563EB', '#B45309', '#DB2777', '#4D7C0F', '#0E7490']
  return <><Bank biz={biz} /><div className="card"><h2>Your store is live</h2><p className="ref">{url}</p>
    <div className="row"><button className="btn" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy link'}</button><Link to={'/s/' + biz.slug} target="_blank">Preview store</Link></div>
    <h3>Accent colour</h3><div className="row">{(biz.sub!.plan === 'professional' ? colors : colors.slice(0, 1)).map((c) => <button key={c} className="btn" aria-label={'Accent ' + c} aria-pressed={biz.accent === c} style={{ background: c, width: 44, outline: biz.accent === c ? '3px solid var(--text)' : undefined }} onClick={() => patch(biz.slug, () => ({ accent: c }))} />)}</div>
    {biz.sub!.plan === 'professional' && <Field label="Announcement banner" required={false} maxLength={90} value={biz.banner ?? ''} onChange={(e) => patch(biz.slug, () => ({ banner: e.target.value }))} />}
    <h3>Products</h3>{biz.products.map((p) => <label key={p.id} className="row"><input type="checkbox" style={{ width: 24 }} checked={p.published} onChange={() => patch(biz.slug, (b) => ({ products: b.products.map((x) => x.id === p.id ? { ...x, published: !x.published } : x) }))} />{p.name}</label>)}</div></>
}
export function Settings({ biz }: P) {
  const { accounts, set, patch } = useStore()
  const [f, setF] = useState({ name: biz.name, slug: biz.slug, logo: biz.logo, whatsapp: biz.whatsapp, payKey: biz.payKey })
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' }), [msg, setMsg] = useState('')
  function save(e: React.FormEvent) {
    e.preventDefault()
    if (f.slug !== biz.slug && accounts[f.slug]) return setMsg('That store link is taken. Try another.')
    const { [biz.slug]: me, ...rest } = accounts
    set({ me: f.slug, accounts: { ...rest, [f.slug]: { ...me, ...f } } }); setMsg('Settings saved.')
  }
  function change(e: React.FormEvent) {
    e.preventDefault()
    if (pw.current !== biz.password) return setMsg('Current password is wrong.')
    if (pw.next !== pw.confirm) return setMsg('New passwords do not match.')
    patch(biz.slug, () => ({ password: pw.next })); setPw({ current: '', next: '', confirm: '' }); setMsg('Password changed.')
  }
  const remove = () => { if (!confirm('Delete this business and all its data?')) return; const { [biz.slug]: _, ...rest } = accounts; set({ me: null, accounts: rest }) }
  const labels = { name: 'Business name', slug: 'Store link name', whatsapp: 'WhatsApp number', payKey: 'Paystack public key' }
  return <>{msg && <p role="status">{msg}</p>}
    <form className="card" onSubmit={save}><ImageInput label="Business logo (then press Save settings)" size={256} onAdd={([logo]) => setF((x) => ({ ...x, logo }))} />{f.logo && <p className="row"><img src={f.logo} alt="Your logo" width={72} height={72} style={{ objectFit: 'cover' }} /><button type="button" className="btn" onClick={() => setF({ ...f, logo: '' })}>Remove logo</button></p>}{(Object.keys(labels) as (keyof typeof labels)[]).map((k) => <Field key={k} label={labels[k]} required={k === 'name' || k === 'slug'} pattern={k === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : k === 'payKey' ? 'pk_(test|live)_.+' : undefined} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}<button className="btn primary">Save settings</button></form>
    <form className="card" onSubmit={change}>{(['current', 'next', 'confirm'] as const).map((k) => <Field key={k} label={{ current: 'Current password', next: 'New password', confirm: 'Confirm new password' }[k]} type="password" minLength={k === 'current' ? undefined : 8} value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} />)}<button className="btn">Change password</button></form>
    <button className="btn err" onClick={remove}>Delete business</button></>
}
