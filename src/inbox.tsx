import { useEffect, useState } from 'react'
import { Biz, Msg, Training, uid, useStore } from './store'
import { add, answer, appKey, send } from './chat'
import { Field } from './ui'
import { markRead } from './firebase'
import './chat.css'
export const unread = (b: Biz, forAdmin = false) => (b.messages ?? []).filter((m) => !m.read && (forAdmin ? m.thread === 'admin' && m.from === 'business' : m.from === 'admin' || m.from === 'customer')).length

export function Bubbles({ list, mine }: { list: Msg[]; mine: (m: Msg) => boolean }) {
  return <div className="msgs" aria-live="polite">{!list.length && <p>No messages yet. Say hello.</p>}
    {list.map((m) => <p key={m.id} className={mine(m) ? 'bubble mine' : 'bubble'}>{m.text}
      <small>{m.ai ? 'AI reply, ' : ''}{new Date(m.at).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'short' })}
        {!mine(m) && <> <a href={`https://translate.google.com/?sl=auto&tl=en&op=translate&text=${encodeURIComponent(m.text)}`} target="_blank" rel="noreferrer">Translate</a></>}</small></p>)}</div>
}
export function Composer({ onSend, suggest }: { onSend: (t: string) => void | Promise<void>; suggest?: () => Promise<string> }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false)
  return <form className="row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onSend(text.trim()); setText('') } }}>
    {suggest && <button type="button" className="btn" disabled={busy} onClick={async () => { setBusy(true); setText(await suggest() || 'Thanks for your message. I will get back to you shortly.'); setBusy(false) }}>{busy ? 'Thinking' : 'Suggest reply'}</button>}
    <input style={{ flex: 1, minWidth: 140 }} aria-label="Message" placeholder="Write a message" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn primary">Send</button></form>
}
type Row = { key: string; name: string; slug: string; thread: string; list: Msg[]; unread: number }
function Chat({ rows, me }: { rows: Row[]; me: 'business' | 'admin' }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(''), [err, setErr] = useState('')
  const { accounts, adminAI, patch } = useStore()
  const row = rows.find((r) => r.key === open)
  const fresh = !!row?.list.some((m) => !m.read && m.from !== me)
  useEffect(() => { if (fresh && row) markRead(row.slug, row.list.filter((m) => !m.read && m.from !== me).map((m) => m.id))
    if (fresh && row) patch(row.slug, (b) => ({ messages: b.messages?.map((m) => m.thread === row.thread && m.from !== me ? { ...m, read: true } : m) })) }, [fresh, open])
  const last = (r: Row) => r.list[r.list.length - 1]
  const shown = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => (last(b)?.at ?? 0) - (last(a)?.at ?? 0))
  const support = row?.thread === 'admin'
  async function reply(text: string) {
    const r = row!, social = r.list.find((m) => m.channel === 'Facebook' || m.channel === 'Instagram')
    setErr('')
    if (social) {
      const res = await fetch('/api/social', { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-key': appKey() }, body: JSON.stringify({ to: r.thread, text }) }).catch(() => null)
      if (!res?.ok) return setErr(`Not sent to ${social.channel}. Check the app key and server setup. Your message: ${text}`)
    }
    send(r.slug, r.thread, me, text)
  }
  return <div className={row ? 'chat card open' : 'chat card'}>
    <aside><input type="search" aria-label="Search chats" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.map((r) => <button key={r.key} className="btn" aria-pressed={r.key === open} onClick={() => setOpen(r.key)}><strong>{r.name}{r.unread ? ` (${r.unread} new)` : ''}</strong><small>{last(r)?.text ?? 'No messages yet'}</small></button>)}
      {!shown.length && <small>No one matches.</small>}</aside>
    <section>{row ? <><div className="row"><button className="btn back" onClick={() => setOpen('')}>Back</button><h2>{row.name}</h2></div>
      <Bubbles list={row.list} mine={(m) => me === 'admin' ? m.from !== 'business' : m.from !== 'customer' && m.from !== 'admin' && m.from !== 'assistant'} />
      {err && <p className="err" role="alert">{err}</p>}
      <Composer key={row.key} onSend={reply} suggest={me === 'business' && support ? undefined : () => answer(row.list, me === 'admin' ? adminAI : accounts[row.slug].ai ?? { style: '', pairs: [], auto: false }, me === 'admin' ? undefined : accounts[row.slug])} /></> : <p>Choose a chat to start.</p>}</section></div>
}
const CHANNELS = ['WhatsApp', 'Instagram', 'Facebook', 'TikTok']
export function Inbox({ biz }: { biz: Biz }) {
  const patch = useStore((s) => s.patch), [note, setNote] = useState(''), [key, setKey] = useState(appKey())
  const all = biz.messages ?? []
  const rows = [...new Set(['admin', ...all.map((m) => m.thread)])].map((t) => {
    const list = all.filter((m) => m.thread === t), c = list.find((m) => m.name)
    return { key: t, thread: t, slug: biz.slug, list, name: t === 'admin' ? 'ABN BizHub support' : c ? c.name + (c.channel ? ` (${c.channel})` : '') : t, unread: list.filter((m) => !m.read && (m.from === 'admin' || m.from === 'customer')).length }
  })
  async function sync() {
    setNote('Fetching messages')
    try {
      const res = await fetch('/api/social', { headers: { 'x-app-key': appKey() } }), d = await res.json()
      if (!res.ok) return setNote(d.error)
      const have = new Set((useStore.getState().accounts[biz.slug].messages ?? []).map((m) => m.id))
      const got: Msg[] = d.messages.filter((m: { id: string }) => !have.has(m.id)).sort((a: Msg, b: Msg) => a.at - b.at).map(({ mine, ...m }: Msg & { mine: boolean }) => ({ ...m, from: mine ? 'business' : 'customer', read: mine }))
      add(biz.slug, ...got); setNote([`${got.length} new messages.`, ...d.errors].join(' '))
    } catch { setNote('Could not reach the server. Social messages work once the app is deployed with its api folder.') }
  }
  return <><Chat rows={rows} me="business" />
    <div className="card"><h2>Social channels</h2>
      <Field label="App key from your developer" type="password" required={false} value={key} onChange={(e) => { setKey(e.target.value); localStorage.setItem('abn-key', e.target.value) }} />
      <div className="row"><button className="btn primary" onClick={sync}>Fetch Facebook and Instagram messages</button><button className="btn" onClick={() => send(biz.slug, 'demo-' + uid(), 'customer', 'How much is the tote bag?', { name: 'Sample customer' })}>Add a sample message</button></div>
      <p role="status">{note}</p><p>WhatsApp and TikTok cannot be fetched yet. Saving a handle below does not connect the account.</p>
      {CHANNELS.map((c) => <Field key={c} label={c + ' handle or number'} required={false} value={biz.socials?.[c] ?? ''} onChange={(e) => patch(biz.slug, (b) => ({ socials: { ...b.socials, [c]: e.target.value } }))} />)}</div></>
}
export function AdminInbox() {
  const accounts = useStore((s) => s.accounts)
  return <Chat me="admin" rows={Object.values(accounts).map((b) => ({ key: b.slug, slug: b.slug, thread: 'admin', name: b.name, list: (b.messages ?? []).filter((m) => m.thread === 'admin'), unread: unread(b, true) }))} />
}
/** Teach the assistant: set instructions, try a question, correct the answer. */
export function Train({ value, save, biz }: { value: Training; save: (t: Training) => void; biz?: Biz }) {
  const [log, setLog] = useState<Msg[]>([]), [fix, setFix] = useState('')
  const m = (from: Msg['from'], text: string): Msg => ({ id: uid(), thread: 'train', from, text, at: Date.now() })
  const q = [...log].reverse().find((x) => x.from === 'customer')?.text
  async function ask(text: string) {
    const next = [...log, m('customer', text)]; setLog(next)
    const a = await answer(next, value, biz)
    setLog([...next, m('assistant', a || 'I do not know this yet. Teach me below.')])
  }
  return <><div className="card"><h2>Train your AI</h2>
    <label><input type="checkbox" style={{ width: 'auto', height: 'auto' }} checked={value.auto} onChange={(e) => save({ ...value, auto: e.target.checked })} /> Reply to new messages automatically</label>
    <label>How it should respond<textarea rows={3} style={{ width: '100%' }} placeholder="Example: Be warm. Delivery in Port Harcourt takes 2 days." value={value.style} onChange={(e) => save({ ...value, style: e.target.value })} /></label>
    <p>Ask a question the way a customer would.</p><Bubbles list={log} mine={(x) => x.from === 'customer'} /><Composer onSend={ask} />
    {q && <form className="row" onSubmit={(e) => { e.preventDefault(); save({ ...value, pairs: [...value.pairs.filter((p) => p.q !== q), { q, a: fix }] }); setFix('') }}><input required style={{ flex: 1 }} aria-label="Better answer" placeholder={`Better answer to “${q}”`} value={fix} onChange={(e) => setFix(e.target.value)} /><button className="btn">Teach this answer</button></form>}</div>
    <div className="card"><h2>Taught answers</h2>{!value.pairs.length && <p>Nothing taught yet.</p>}{value.pairs.map((p) => <p key={p.q}><strong>{p.q}</strong><br />{p.a} <button className="btn" onClick={() => save({ ...value, pairs: value.pairs.filter((x) => x !== p) })}>Remove</button></p>)}</div></>
}
