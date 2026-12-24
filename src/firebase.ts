// All the Firebase code lives in this file. It is ordinary JavaScript with type labels.
import { initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInAnonymously, signOut } from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, getFirestore, onSnapshot, query, setDoc, updateDoc, where, type Query } from 'firebase/firestore'
import { Biz, Msg, Notice, Order, blank, useStore } from './store'
import { autoReply } from './chat'
import { toast } from './toast'
const e = import.meta.env
const app = e.VITE_FIREBASE_API_KEY ? initializeApp({ apiKey: e.VITE_FIREBASE_API_KEY, authDomain: e.VITE_FIREBASE_AUTH_DOMAIN, projectId: e.VITE_FIREBASE_PROJECT_ID, appId: e.VITE_FIREBASE_APP_ID }) : null
export const auth = app && getAuth(app)
export const db = app && getFirestore(app)
const clean = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) // Firestore rejects "undefined"
const failed = () => toast('Online save or load failed. Check your Firestore rules.')
const put = (slug: string, fn: (b: Biz) => Partial<Biz>) => useStore.getState().patch(slug, fn)

// ---------- chat ----------
export const saveMsg = (slug: string, m: Msg) => { if (db) setDoc(doc(db, 'stores', slug, 'messages', m.id), clean(m)).catch(failed) }
export const markRead = (slug: string, ids: string[]) => { if (db) ids.forEach((id) => updateDoc(doc(db, 'stores', slug, 'messages', id), { read: true }).catch(() => {})) }
function listen(slug: string, q: Query, side: 'business' | 'admin' | 'customer') {
  const since = Date.now()
  return onSnapshot(q, (snap) => {
    const got = snap.docs.map((d) => d.data() as Msg)
    put(slug, (b) => ({ messages: [...(b?.messages ?? []).filter((m) => !got.some((g) => g.id === m.id)), ...got].sort((x, y) => x.at - y.at) }))
    // the receiving side writes the AI reply, so its app must be open
    if (side !== 'customer') snap.docChanges().forEach((c) => { const m = c.doc.data() as Msg; if (c.type === 'added' && m.at > since) autoReply(slug, m, side) })
  }, failed)
}
const messages = (slug: string) => collection(db!, 'stores', slug, 'messages')
export const watchChat = (slug: string, thread: string) => db ? listen(slug, query(messages(slug), where('thread', '==', thread)), 'customer') : undefined
/** Customers get an invisible "anonymous" login so only they can read their own chat. */
export async function customerId() {
  if (!auth) return 'web-' + Math.random().toString(36).slice(2, 10)
  await auth.authStateReady()
  return (auth.currentUser ?? (await signInAnonymously(auth)).user).uid
}

// ---------- notifications ----------
export const saveNotice = (n: Notice) => { if (db) setDoc(doc(db, 'notices', n.id), n).catch(failed) }
export const removeNotice = (id: string) => { if (db) deleteDoc(doc(db, 'notices', id)).catch(failed) }

// ---------- stores and orders ----------
export const slugTaken = async (slug: string) => !!db && (await getDoc(doc(db, 'stores', slug))).exists()
export const placeOrder = async (slug: string, o: Order) => { if (db) await setDoc(doc(db, 'stores', slug, 'orders', o.ref), o) }
export function watchStore(slug: string) {
  if (!db) return
  return onSnapshot(doc(db, 'stores', slug), (s) => { if (s.exists()) put(slug, (b) => b?.email ? {} : ({ ...(b ?? blank('', '', '', slug)), ...s.data() })) })
}
export async function loadBiz(uid: string) {
  const saved = (await getDoc(doc(db!, 'businesses', uid))).data() as Biz | undefined
  if (saved) useStore.setState((s) => ({ accounts: { ...s.accounts, [saved.slug]: { ...saved, messages: s.accounts[saved.slug]?.messages } }, me: saved.slug }))
  return saved
}
export const isAdmin = async (uid: string) => !!db && (await getDoc(doc(db, 'admins', uid))).exists()

if (auth && db) {
  let stops: (() => void)[] = [], timer = 0
  onAuthStateChanged(auth, async (u) => {
    stops.forEach((s) => s()); stops = []
    if (!u || u.isAnonymous) return
    stops.push(onSnapshot(collection(db, 'notices'), (snap) => useStore.setState({ notices: snap.docs.map((d) => d.data() as Notice).sort((a, b) => b.at - a.at) }), failed))
    if (await isAdmin(u.uid)) {
      useStore.setState({ admin: true, me: null, accounts: {} })
      const watched = new Set<string>()
      stops.push(onSnapshot(collection(db, 'businesses'), (snap) => snap.docs.forEach((d) => {
        const b = d.data() as Biz
        useStore.setState((s) => ({ accounts: { ...s.accounts, [b.slug]: { ...b, messages: s.accounts[b.slug]?.messages } } }))
        if (!watched.has(b.slug)) { watched.add(b.slug); stops.push(listen(b.slug, query(messages(b.slug), where('thread', '==', 'admin')), 'admin')) }
      }), failed))
      return
    }
    const b = await loadBiz(u.uid)
    const slug = b?.slug ?? useStore.getState().me
    if (!slug) return
    stops.push(onSnapshot(collection(db, 'stores', slug, 'orders'), (snap) => put(slug, (x) => ({ orders: [...snap.docs.map((d) => d.data() as Order).filter((o) => !x.orders.some((y) => y.ref === o.ref)), ...x.orders] })), () => {}))
    // a new account needs its store saved before the chat rules allow reading
    setTimeout(() => stops.push(listen(slug, messages(slug), 'business')), b ? 0 : 3000)
  })
  useStore.subscribe((s, prev) => {
    if ((prev.me && !s.me && !s.admin) || (prev.admin && !s.admin)) { signOut(auth); return }
    const u = auth.currentUser, b = s.me ? s.accounts[s.me] : null
    if (!u || !b || b.email !== u.email || prev.accounts[b.slug] === b) return
    clearTimeout(timer)
    timer = window.setTimeout(async () => {
      const { password, messages: chat, ...safe } = b
      const pub = { owner: u.uid, name: b.name, slug: b.slug, accent: b.accent, logo: b.logo, banner: b.banner ?? '', whatsapp: b.whatsapp, bank: b.bank ?? null, sub: b.sub, suspended: b.suspended, products: b.products.filter((p) => p.published) }
      try {
        await setDoc(doc(db, 'businesses', u.uid), clean({ ...safe, password: '' }))
        await setDoc(doc(db, 'stores', b.slug), clean(pub))
      } catch { failed() }
    }, 800)
  })
}
