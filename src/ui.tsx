import { useState } from 'react'
import { naira } from './store'
export function Field(p: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = p
  return <label>{label}<input required {...rest} /></label>
}
export function Paystack({ amount, meta, onPaid, onClose }: { amount: number; meta: object; onPaid: (reference: string) => void; onClose: () => void }) {
  const [email, setEmail] = useState('')
  const key = import.meta.env.VITE_PAYSTACK_PK
  function live() {
    const run = () => (window as any).PaystackPop.setup({ key, email, amount, currency: 'NGN', metadata: meta, callback: (r: { reference: string }) => onPaid(r.reference), onClose }).openIframe()
    if ((window as any).PaystackPop) return run()
    document.head.append(Object.assign(document.createElement('script'), { src: 'https://js.paystack.co/v1/inline.js', onload: run }))
  }
  return <div className="scrim" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
    <form className="card" role="dialog" aria-modal="true" aria-label="Pay with Paystack" onSubmit={(e) => { e.preventDefault(); if (key) live() }}>
      <h2>Pay with Paystack</h2><p className="money">{naira(amount)}</p>
      {!key && <p className="err">Card payment is not set up yet. Please contact ABN BizHub.</p>}
      <Field label="Email" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <div className="row"><button className="btn primary" disabled={!key}>Pay {naira(amount)}</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
    </form>
  </div>
}
