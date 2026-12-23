import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Biz, DAY, naira } from './store'
let prompt: any = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; window.dispatchEvent(new Event('can-install')) })
export function InstallButton() {
  const [, tick] = useState(0), [help, setHelp] = useState(false)
  useEffect(() => { const f = () => tick((n) => n + 1); window.addEventListener('can-install', f); return () => window.removeEventListener('can-install', f) }, [])
  if (matchMedia('(display-mode: standalone)').matches) return null
  return <><button className="btn primary" onClick={async () => { if (prompt) { await prompt.prompt(); prompt = null } else setHelp(!help) }}>Install app</button>
    {help && <span role="status">In your browser menu choose “Install app”. On iPhone, tap Share, then “Add to Home Screen”.</span>}</>
}
export function ImageInput({ label, size, multiple, onAdd }: { label: string; size: number; multiple?: boolean; onAdd: (urls: string[]) => void }) {
  const [err, setErr] = useState('')
  async function read(files: File[]) {
    try {
      onAdd(await Promise.all(files.slice(0, 4).map(async (file) => {
        const img = await createImageBitmap(file), k = Math.min(1, size / Math.max(img.width, img.height))
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
        const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height)
        return c.toDataURL('image/jpeg', 0.75)
      }))); setErr('')
    } catch { setErr('That picture could not be read. Try a JPG or PNG.') }
  }
  return <label>{label}<input type="file" accept="image/*" multiple={multiple} onChange={(e) => { read([...(e.target.files ?? [])]); e.target.value = '' }} />{err && <span className="err">{err}</span>}</label>
}
export const waNumber = (n: string) => n.replace(/\D/g, '').replace(/^0/, '234')
export function Report({ biz }: { biz: Biz }) {
  const [days, setDays] = useState(1)
  if (biz.sub!.plan !== 'professional') return <div className="card"><h2>Sales and profit reports</h2><p>Send yourself what you sold and what you made, by WhatsApp or email.</p><Link to="/choose-plan">Upgrade to Professional</Link></div>
  const since = days === 1 ? new Date().setHours(0, 0, 0, 0) : Date.now() - days * DAY
  const by: Record<string, { qty: number; revenue: number; profit: number }> = {}
  biz.orders.filter((o) => o.status === 'paid' && o.at >= since).forEach((o) => {
    const r = (by[o.item] ??= { qty: 0, revenue: 0, profit: 0 }), cost = biz.products.find((p) => p.name === o.item)?.cost ?? 0
    r.qty += o.qty; r.revenue += o.total; r.profit += o.total - cost * o.qty
  })
  const rows = Object.entries(by).sort((a, b) => b[1].profit - a[1].profit)
  const sum = (k: 'qty' | 'revenue' | 'profit') => rows.reduce((n, [, r]) => n + r[k], 0)
  const spent = biz.expenses.filter((e) => Date.parse(e.date + 'T23:59:59') >= since).reduce((n, e) => n + e.amount, 0)
  const period = days === 1 ? 'Today' : `Last ${days} days`
  const text = `${biz.name}: ${period}\nItems sold: ${sum('qty')}\nSales: ${naira(sum('revenue'))}\nExpenses: ${naira(spent)}\nProfit after product cost and expenses: ${naira(sum('profit') - spent)}`
  return <div className="card"><h2>Sales and profit report</h2>
    <div className="row">{[1, 7, 30].map((d) => <button key={d} className="btn" aria-pressed={d === days} onClick={() => setDays(d)}>{d === 1 ? 'Today' : d + ' days'}</button>)}</div>
    <p style={{ whiteSpace: 'pre-line' }}>{text}</p>
    {rows.map(([name, r]) => <p key={name}>{name}: {r.qty} sold, <span className="money">{naira(r.profit)}</span> profit before expenses</p>)}
    <div className="row">{biz.whatsapp ? <a href={`https://wa.me/${waNumber(biz.whatsapp)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Send to my WhatsApp</a> : <Link to="/app/settings">Add your WhatsApp number</Link>}
      <a href={`mailto:${biz.email}?subject=${encodeURIComponent(biz.name + ' report')}&body=${encodeURIComponent(text)}`}>Send by email</a></div></div>
}
