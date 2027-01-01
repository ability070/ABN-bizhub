import { ReactNode, useState } from 'react'
import { sendEmailVerification, signOut } from 'firebase/auth'
import { auth } from './firebase'
import { useStore } from './store'
/** Shows the page only after the email link has been clicked. */
export function Verified({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(!!auth?.currentUser?.emailVerified), [note, setNote] = useState('')
  const reset = useStore((s) => s.reset)
  if (ok) return <>{children}</>
  async function check() {
    const u = auth!.currentUser!
    await u.reload()
    if (!u.emailVerified) return setNote('Not confirmed yet. Open the link in your email first.')
    await u.getIdToken(true); setOk(true)
  }
  return <main className="wrap" style={{ maxWidth: 480 }}><h1>Confirm your email</h1>
    <p>We sent a link to {auth?.currentUser?.email}. Open it, then come back here. Check your spam folder too.</p><p role="status">{note}</p>
    <p className="row"><button className="btn primary" onClick={check}>I have clicked the link</button>
      <button className="btn" onClick={() => sendEmailVerification(auth!.currentUser!).then(() => setNote('A new link is on its way.'), () => setNote('Please wait a few minutes, then try again.'))}>Send it again</button>
      <button className="btn" onClick={() => signOut(auth!).then(reset)}>Use another account</button></p></main>
}
