import { useState } from 'react'
import { naira, useStore } from './store'
export function Field(p: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = p
  return <label>{label}<input required {...rest} /></label>
}
export function Paystack({ amount, onPaid, onClose }: { amount: number; onPaid: () => void; onClose: () => void }) {
  const [email, setEmail] = useState('')
  const key = useStore((s) => s.paystackKey) || import.meta.env.VITE_PAYSTACK_PK
  function live() {
    const run = () => (window as any).PaystackPop.setup({ key, email, amount, currency: 'NGN', callback: () => onPaid(), onClose }).openIframe()
    if ((window as any).PaystackPop) return run()
    document.head.append(Object.assign(document.createElement('script'), { src: 'https://js.paystack.co/v1/inline.js', onload: run }))
  }
  return <div className="scrim" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
    <form className="card" role="dialog" aria-modal="true" aria-label="Paystack simulator" onSubmit={(e) => { e.preventDefault(); key ? live() : onPaid() }}>
      <h2>{key ? 'Pay with Paystack' : 'Paystack simulator'}</h2><p className="money">{naira(amount)}</p>
      <Field label="Email" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <div className="row"><button className="btn primary">Pay {naira(amount)}</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
    </form>
  </div>
}
