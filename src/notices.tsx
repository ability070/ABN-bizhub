import { useEffect, useState } from 'react'
import { Biz, uid, useStore } from './store'
import { Field } from './ui'
import { toast } from './toast'
import { removeNotice, saveNotice } from './firebase'
export const newNotices = (b: Biz, n: { at: number }[]) => n.filter((x) => x.at > (b.seen ?? 0)).length
export function Notices({ biz }: { biz: Biz }) {
  const { notices, patch } = useStore()
  useEffect(() => { if (newNotices(biz, notices)) patch(biz.slug, () => ({ seen: Date.now() })) }, [notices])
  return <><h2>Notifications</h2>{!notices.length && <p>No updates yet.</p>}{notices.map((n) => <div className="card" key={n.id}><h3>{n.title}</h3><p>{n.text}</p><small>{new Date(n.at).toLocaleString('en-NG')}</small></div>)}</>
}
export function Broadcast() {
  const { notices, set } = useStore(), [title, setTitle] = useState(''), [text, setText] = useState('')
  return <><form className="card" onSubmit={(e) => { e.preventDefault(); const n = { id: uid() + Date.now(), title, text, at: Date.now() }; set({ notices: [n, ...notices] }); saveNotice(n); setTitle(''); setText(''); toast('Update sent to all businesses') }}>
    <h2>Send an update to all businesses</h2><Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} /><Field label="Message" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn primary">Send update</button></form>
    {notices.map((n) => <div className="card" key={n.id}><strong>{n.title}</strong><p>{n.text}</p><button className="btn" onClick={() => { removeNotice(n.id); set({ notices: notices.filter((x) => x.id !== n.id) }) }}>Delete</button></div>)}</>
}
