import { useState } from 'react'
import { naira } from './store'
export function Field(p: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = p
  return <label>{label}<input required {...rest} /></label>
}
export function Paystack({ amount, onPaid, onClose }: { amount: number; onPaid: () => void; onClose: () => void }) {
  const [email, setEmail] = useState('')
  return <div className="scrim" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
    <form className="card" role="dialog" aria-modal="true" aria-label="Paystack simulator" onSubmit={(e) => { e.preventDefault(); onPaid() }}>
      <h2>Paystack simulator</h2><p className="money">{naira(amount)}</p>
      <Field label="Email" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <div className="row"><button className="btn primary">Pay {naira(amount)}</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
    </form>
  </div>
}
