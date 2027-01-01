import { useState } from 'react'
import { Cart } from './cart'
import { Link } from 'react-router-dom'
import { PLANS, naira } from './store'
import { InstallButton } from './extra'
const features = [['Products', 'Add stock, prices and photos.'], ['Sales', 'See every order and who bought it.'], ['Expenses', 'Know where the money goes.'], ['Your own store', 'Share one link with buyers.'], ['Direct payments', 'Buyers pay into your own bank account.'], ['Dashboard', 'Revenue and profit at a glance.']]
const compare = [['AI customer replies', 'No', 'Yes'], ['Sales and profit reports', 'No', 'Yes'], ['Profit per product', 'No', 'Yes'], ['Store banner', 'No', 'Yes'], ['Products', '25', 'Unlimited'], ['Chart range', '30 days', '90 days'], ['CSV export', 'No', 'Yes'], ['Store accents', '1', '6'], ['Hide “Powered by”', 'No', 'Yes']]
const faq = [['How long is the trial?', '7 days with your plan’s full features.'], ['What happens when it ends?', 'Your features lock until you pay. Your data stays.'], ['Who receives buyer payments?', 'You do. Buyers transfer to your bank account and you confirm it.']]
export function Home() {
  const [open, setOpen] = useState(false)
  return <>
    <nav className="top"><strong>ABN BizHub</strong><button className="btn burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '×' : '☰'}</button><div className={open ? 'links open' : 'links'} onClick={() => setOpen(false)}><a className="anchor" href="#features">Features</a><a className="anchor" href="#how">How it works</a><a className="anchor" href="#pricing">Pricing</a><Link to="/login">Log in</Link><Link className="btn primary" to="/register">Start free trial</Link><InstallButton /></div></nav>
    <header className="hero"><div className="wrap split"><div><h1 aria-label="Run your business. Sell anywhere.">{'Run your business. Sell anywhere.'.split(' ').map((w, i) => <span aria-hidden key={i} className="w" style={{ animationDelay: i * 90 + 'ms' }}>{w} </span>)}</h1><p className="late">Your online store, orders, customer chat and profit, in one place.</p><Link className="btn cta" to="/register">Start your 7-day free trial</Link></div><Cart chips={['🛍️ Your own store', '💬 Customer chat', '📦 Products', '💰 Direct payments', '📊 Sales reports']} /></div></header>
    <div className="marquee" aria-hidden><div>{'🛒 Sell online  ✦  📲 Share one link  ✦  🏦 Get paid to your bank  ✦  🤖 AI replies on Professional  ✦  '.repeat(6)}</div></div>
    <main className="wrap">
      <section id="features"><h2>What you can do</h2><div className="grid">{features.map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div></section>
      <section id="how"><h2>How it works</h2><ol><li>Create your account and choose a plan.</li><li>Add your products and publish them.</li><li>Share your store link and get paid.</li></ol></section>
      <section id="pricing"><h2>Pricing</h2><div className="grid">{Object.values(PLANS).map((p) => <div className="card" key={p.name}><h3>{p.name}</h3><p className="big">{naira(p.price)}/month</p><Link to="/register">Choose {p.name}</Link></div>)}</div>
        <div className="scroll"><table><thead><tr><th>Feature</th><th>Starter</th><th>Professional</th></tr></thead><tbody>{compare.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table></div></section>
      <section><h2>Questions</h2>{faq.map(([q, a]) => <details className="card" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
      <footer><p>ABN BizHub</p></footer>
    </main>
  </>
}
