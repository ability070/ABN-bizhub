import { setOrderStatus } from './firebase'
import { useState } from 'react'
import { Biz, DAY, naira, useStore } from './store'
import { Field } from './ui'
import { toast } from './toast'
export function Chart({ biz }: { biz: Biz }) {
  const [range, setRange] = useState(30)
  const days = Array.from({ length: range }, (_, i) => new Date(Date.now() - (range - 1 - i) * DAY).toISOString().slice(0, 10))
  const rev = days.map((d) => biz.orders.filter((o) => o.status === 'paid' && new Date(o.at).toISOString().slice(0, 10) === d).reduce((n, o) => n + o.total, 0))
  const exp = days.map((d) => biz.expenses.filter((e) => e.date === d).reduce((n, e) => n + e.amount, 0))
  const max = Math.max(1, ...rev, ...exp)
  const pts = (v: number[]) => v.map((y, i) => `${(i / (range - 1)) * 600},${190 - (y / max) * 180}`).join(' ')
  return <div className="card"><div className="row"><h2>Revenue (green) and expenses (amber)</h2>{[7, 30, 90].filter((r) => r < 90 || biz.sub!.plan === 'professional').map((r) => <button key={r} className="btn" aria-pressed={r === range} onClick={() => setRange(r)}>{r} days</button>)}</div>
    <svg viewBox="0 0 600 200" width="100%" role="img" aria-label={`Revenue ${naira(rev.reduce((a, b) => a + b, 0))}, expenses ${naira(exp.reduce((a, b) => a + b, 0))}`}><polyline points={pts(rev)} fill="none" stroke="#12A15E" strokeWidth="3" /><polyline points={pts(exp)} fill="none" stroke="#F59E0B" strokeWidth="3" /></svg>
    <p className="money">Highest day: {naira(Math.max(...rev))}</p></div>
}
export function Sales({ biz }: { biz: Biz }) {
  const patch = useStore((s) => s.patch)
  const [status, setStatus] = useState(''), [item, setItem] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState(''), [open, setOpen] = useState('')
  const rows = biz.orders.filter((o) => { const d = new Date(o.at).toISOString().slice(0, 10); return (!status || o.status === status) && (!item || o.item === item) && (!from || d >= from) && (!to || d <= to) }).sort((a, b) => b.at - a.at)
  const totals = rows.filter((o) => o.status === 'paid').reduce<Record<string, number>>((m, o) => ({ ...m, [o.item]: (m[o.item] ?? 0) + o.total }), {})
  const sel = biz.orders.find((o) => o.ref === open)
  function csv() {
    const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
    const text = [['Ref', 'Date', 'Buyer', 'Phone', 'Item', 'Qty', 'Naira', 'Status'], ...rows.map((o) => [o.ref, new Date(o.at).toISOString(), o.buyer, o.phone, o.item, o.qty, o.total / 100, o.status])].map((r) => r.map(cell).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'sales.csv'; a.click(); URL.revokeObjectURL(a.href)
  }
  return <>
    <div className="grid">
      <label>Status<br /><select className="btn" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="pending">Awaiting confirmation</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label>
      <label>Product<br /><select className="btn" value={item} onChange={(e) => setItem(e.target.value)}><option value="">All</option>{[...new Set(biz.orders.map((o) => o.item))].map((n) => <option key={n}>{n}</option>)}</select></label>
      <Field label="From" type="date" required={false} value={from} onChange={(e) => setFrom(e.target.value)} />
      <Field label="To" type="date" required={false} value={to} onChange={(e) => setTo(e.target.value)} /></div>
    {biz.sub!.plan === 'professional' ? <button className="btn" onClick={csv}>Export CSV</button> : <p>Upgrade to Professional to export CSV.</p>}
    <div className="grid">{Object.entries(totals).map(([k, v]) => <div className="card" key={k}>{k}<div className="money">{naira(v)}</div></div>)}</div>
    {!rows.length ? <p>No sales match.</p> : <div className="card scroll"><table><tbody>{rows.map((o) => <tr key={o.ref}><td><button className="btn ref" onClick={() => setOpen(o.ref)}>{o.ref}</button></td><td>{o.buyer}</td><td>{o.qty} × {o.item}</td><td className="money">{naira(o.total)}</td><td>{o.status}</td></tr>)}</tbody></table></div>}
    {sel && <aside className="drawer card" role="dialog" aria-label="Order details" onKeyDown={(e) => e.key === 'Escape' && setOpen('')}><button className="btn" autoFocus onClick={() => setOpen('')}>Close</button>
      <h2 className="ref">{sel.ref}</h2><p>{sel.buyer}, {sel.phone}</p><p>{sel.qty} × {sel.item}</p><p className="big">{naira(sel.total)}</p><p>{new Date(sel.at).toLocaleString('en-NG')}, {sel.status}</p>
      {sel.status === 'pending' && <button className="btn primary" onClick={() => { patch(biz.slug, (b) => ({ orders: b.orders.map((x) => x.ref === sel.ref ? { ...x, status: 'paid' } : x), products: b.products.map((p) => p.name === sel.item ? { ...p, stock: Math.max(0, p.stock - sel.qty) } : p) })); setOrderStatus(biz.slug, sel.ref, 'paid'); toast('Payment confirmed') }}>Confirm money received</button>}
      {sel.status === 'paid' && <button className="btn" onClick={() => { patch(biz.slug, (b) => ({ orders: b.orders.map((x) => x.ref === sel.ref ? { ...x, status: 'refunded' } : x) })); setOrderStatus(biz.slug, sel.ref, 'refunded'); toast('Order marked refunded') }}>Mark refunded</button>}</aside>}
  </>
}
