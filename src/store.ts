import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
export const DAY = 864e5
export const PLANS = { starter: { name: 'Starter', price: 500000 }, professional: { name: 'Professional', price: 1000000 } }
export type PlanId = keyof typeof PLANS
export type Product = { id: string; name: string; price: number; cost: number; stock: number; description: string; published: boolean; images?: string[] }
export type Expense = { id: string; category: string; amount: number; note: string; date: string }
export type Order = { ref: string; buyer: string; phone: string; item: string; qty: number; total: number; status: 'pending' | 'paid' | 'refunded'; at: number }
export type Biz = { email: string; password: string; name: string; slug: string; sub: null | { plan: PlanId; status: 'trialing' | 'active'; endsAt: number }; products: Product[]; orders: Order[]; expenses: Expense[]; payments: { ref: string; plan: PlanId; amount: number; at: number }[]; accent: string; logo: string; whatsapp: string; payKey: string; suspended: boolean; banner?: string; messages?: Msg[]; socials?: Record<string, string>; ai?: Training; seen?: number; bank?: { bank: string; account: string; holder: string } }
export type Training = { style: string; pairs: { q: string; a: string }[]; auto: boolean }
export type Notice = { id: string; title: string; text: string; at: number }
export type Msg = { id: string; thread: string; from: 'business' | 'admin' | 'assistant' | 'customer'; text: string; at: number; read?: boolean; name?: string; channel?: string; ai?: boolean }
export const naira = (kobo: number) => '₦' + (kobo / 100).toLocaleString('en-NG')
export const uid = () => Math.random().toString(36).slice(2, 8)
export const isLive = (b: Biz) => !b.suspended && !!b.sub && b.sub.endsAt > Date.now()

export const blank = (email: string, password: string, name: string, slug: string): Biz => ({ email, password, name, slug, sub: null, products: [], orders: [], expenses: [], payments: [], accent: '#12A15E', logo: '', whatsapp: '', payKey: '', suspended: false })
function others(): Record<string, Biz> {
  const rows: [string, PlanId, 'trialing' | 'active', number, boolean][] = [['Chidi Electronics', 'professional', 'active', 20, false], ['Amaka Fashion House', 'starter', 'trialing', 4, false], ['Mama Nkechi Kitchen', 'starter', 'active', -3, false], ['Tunde Logistics', 'starter', 'active', 12, false], ['Zainab Beauty', 'professional', 'active', 15, true]]
  return Object.fromEntries(rows.map(([name, plan, status, days, suspended]) => {
    const slug = name.toLowerCase().replace(/ /g, '-')
    const payments = status === 'active' ? [{ ref: 'SUB-' + slug, plan, amount: PLANS[plan].price, at: Date.now() - (30 - days) * DAY }] : []
    return [slug, { ...blank(slug + '@abnbizhub.demo', 'Demo@1234', name, slug), sub: { plan, status, endsAt: Date.now() + days * DAY }, payments, suspended }]
  }))
}
function seed(): Biz {
  const rows: [string, number, number][] = [['Ankara Tote Bag', 12500, 14], ['Bluetooth Earbuds', 18000, 3], ['Jollof Spice Kit', 6500, 40], ['Adire Scarf', 9000, 2]]
  const products = rows.map(([name, p, stock], i) => ({ id: 'p' + i, name, price: p * 100, cost: p * 60, stock, description: name + ' from Ability Stores.', published: true }))
  const orders: Order[] = Array.from({ length: 12 }, (_, i) => {
    const p = products[i % 4]
    return { ref: 'ABN-SEED' + i, buyer: ['Ada', 'Emeka', 'Bisi'][i % 3], phone: '0800000000' + (i % 10), item: p.name, qty: 1, total: p.price, status: 'paid', at: Date.now() - i * 2 * DAY }
  })
  const expenses = [{ id: 'e1', category: 'Stock', amount: 4500000, note: 'Restock', date: new Date().toISOString().slice(0, 10) }, { id: 'e2', category: 'Transport', amount: 600000, note: 'Dispatch rider', date: new Date().toISOString().slice(0, 10) }]
  return { ...blank('ability@abnbizhub.demo', 'Demo@1234', 'Ability Stores', 'ability-stores'), expenses, sub: { plan: 'starter', status: 'trialing', endsAt: Date.now() + 6 * DAY }, products, orders }
}
type State = { accounts: Record<string, Biz>; me: string | null; admin: boolean; notices: Notice[]; paystackKey?: string; adminAI: Training; set: (s: Partial<State>) => void; patch: (slug: string, fn: (b: Biz) => Partial<Biz>) => void; reset: () => void }
export const useStore = create<State>()(persist((set) => ({
  accounts: { 'ability-stores': seed(), ...others() }, me: null, admin: false, notices: [], adminAI: { style: '', pairs: [], auto: true },
  set: (s) => set(s),
  patch: (slug, fn) => set((s) => ({ accounts: { ...s.accounts, [slug]: { ...s.accounts[slug], ...fn(s.accounts[slug]) } } })),
  reset: () => set({ notices: [], adminAI: { style: '', pairs: [], auto: true }, accounts: { 'ability-stores': seed(), ...others() }, me: null, admin: false }),
}), { name: 'abn-demo-2', storage: createJSONStorage(() => ({ getItem: (k) => localStorage.getItem(k), removeItem: (k) => localStorage.removeItem(k), setItem: (k, v) => { try { localStorage.setItem(k, v) } catch { alert('Device storage is full, so this change will be lost on reload. Remove some photos.') } } })) }))
// keeps a storefront tab and a seller tab in step
window.addEventListener('storage', () => useStore.persist.rehydrate())
