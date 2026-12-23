import { create } from 'zustand'
type T = { id: number; msg: string; undo?: () => void }
const useToasts = create<{ list: T[] }>(() => ({ list: [] }))
const drop = (id: number) => useToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) }))
export function toast(msg: string, undo?: () => void) {
  const id = Date.now() + Math.random()
  useToasts.setState((s) => ({ list: [...s.list, { id, msg, undo }] }))
  setTimeout(() => drop(id), 4000)
}
export function Toasts() {
  return <div className="toasts" role="status">{useToasts((s) => s.list).map((t) => <div className="card row" key={t.id}>{t.msg}
    {t.undo && <button className="btn" onClick={() => { t.undo!(); drop(t.id) }}>Undo</button>}<button className="btn" aria-label="Dismiss" onClick={() => drop(t.id)}>×</button></div>)}</div>
}
export function ThemeToggle() {
  const flip = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('abn-theme', t) }
  return <button className="btn" onClick={flip}>Light / dark</button>
}
