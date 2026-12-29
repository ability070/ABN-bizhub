import { create } from 'zustand'
import { persist } from 'zustand/middleware'
export const DAY = 864e5
export const PLANS = { starter: { name: 'Starter', price: 500000 }, professional: { name: 'Professional', price: 1000000 } }
export type PlanId = keyof typeof PLANS
export type Product = { id: string; name: string; price: number; cost: number; stock: number; description: string; published: boolean; images?: string[] }
export type Expense = { id: string; category: string; amount: number; note: string; date: string }
export type Order = { customer?: string; ref: string; buyer: string; phone: string; item: string; qty: number; total: number; status: 'pending' | 'paid' | 'refunded'; at: number }
export type Biz = { email: string; password: string; name: string; slug: string; sub: null | { plan: PlanId; status: 'trialing' | 'active'; endsAt: number }; products: Product[]; orders: Order[]; expenses: Expense[]; payments: { ref: string; plan: PlanId; amount: number; at: number }[]; accent: string; logo: string; whatsapp: string; payKey: string; suspended: boolean; banner?: string; messages?: Msg[]; socials?: Record<string, string>; ai?: Training; seen?: number; bank?: { bank: string; account: string; holder: string } }
export type Training = { style: string; pairs: { q: string; a: string }[]; auto: boolean }
export type Notice = { id: string; title: string; text: string; at: number }
export type Msg = { id: string; thread: string; from: 'business' | 'admin' | 'assistant' | 'customer'; text: string; at: number; read?: boolean; name?: string; channel?: string; ai?: boolean }
export const naira = (kobo: number) => '₦' + (kobo / 100).toLocaleString('en-NG')
export const uid = () => Math.random().toString(36).slice(2, 8)
export const isLive = (b: Biz) => !b.suspended && !!b.sub && b.sub.endsAt > Date.now()

export const blank = (email: string, password: string, name: string, slug: string): Biz => ({ email, password, name, slug, sub: null, products: [], orders: [], expenses: [], payments: [], accent: '#12A15E', logo: '', whatsapp: '', payKey: '', suspended: false })
type State = { accounts: Record<string, Biz>; me: string | null; admin: boolean; ready: boolean; notices: Notice[]; paystackKey?: string; adminAI: Training; set: (s: Partial<State>) => void; patch: (slug: string, fn: (b: Biz) => Partial<Biz>) => void; reset: () => void }
export const useStore = create<State>()(persist((set) => ({
  accounts: {}, me: null, admin: false, ready: false, notices: [], adminAI: { style: '', pairs: [], auto: true },
  set: (s) => set(s),
  patch: (slug, fn) => set((s) => ({ accounts: { ...s.accounts, [slug]: { ...s.accounts[slug], ...fn(s.accounts[slug]) } } })),
  reset: () => set({ accounts: {}, me: null, admin: false }),
  // business data lives in Firestore; only the admin's AI training stays in this browser
}), { name: 'abn-live', partialize: (s) => ({ adminAI: s.adminAI }) }))
localStorage.removeItem('abn-demo-2')
