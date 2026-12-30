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
const failed = (x?: any) => {
  console.error(x)
  if (auth?.currentUser) toast(`Could not sync (${x?.code ?? 'unknown'}): ${String(x?.message ?? '').slice(0, 80)}`)
}
const put = (slug: string, fn: (b: Biz) => Partial<Biz>) => useStore.getState().patch(slug, fn)

// ---------- chat ----------
export const saveMsg = (slug: string, m: Msg) => { return db ? setDoc(doc(db, 'stores', slug, 'messages', m.id), clean(m)).catch(failed) : Promise.resolve() }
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

export async function requestReply(slug: string) {
  if (!auth?.currentUser) return
  await fetch('/api/reply', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await auth.currentUser.getIdToken()) }, body: JSON.stringify({ slug }) }).catch(() => {})
}

// ---------- order status ----------
export const setOrderStatus = (slug: string, ref: string, status: Order['status']) => { if (db) updateDoc(doc(db, 'stores', slug, 'orders', ref), { status }).catch(() => toast('The customer could not be updated. Check your Firestore rules.')) }
export function watchOrder(slug: string, ref: string, show: (o: Order) => void) {
  let stop: (() => void) | undefined, gone = false
  auth?.authStateReady().then(() => { if (!gone && db) stop = onSnapshot(doc(db, 'stores', slug, 'orders', ref), (s) => { if (s.exists()) show(s.data() as Order) }, () => {}) })
  return () => { gone = true; stop?.() }
}

// ---------- notifications ----------
export const saveNotice = (n: Notice) => { if (db) setDoc(doc(db, 'notices', n.id), n).catch(failed) }
export const removeNotice = (id: string) => { if (db) deleteDoc(doc(db, 'notices', id)).catch(failed) }

// ---------- stores and orders ----------
export const slugTaken = async (slug: string) => !!db && (await getDoc(doc(db, 'stores', slug))).exists()
export const placeOrder = async (slug: string, o: Order) => { if (db) await setDoc(doc(db, 'stores', slug, 'orders', o.ref), o) }
export function watchStore(slug: string, done: () => void) {
  if (!db) return done()
  let stopPlan: (() => void) | undefined
  const stopStore = onSnapshot(doc(db, 'stores', slug), (s) => {
    if (!s.exists()) return done()
    if (useStore.getState().accounts[slug]?.email) return done() // the owner already has fuller data
    put(slug, (b) => ({ ...(b ?? blank('', '', '', slug)), ...s.data(), sub: b?.sub ?? null, suspended: !!b?.suspended }))
    stopPlan ??= onSnapshot(doc(db, 'subscriptions', s.data().owner), (p) => { put(slug, () => plan(p.data())); done() }, done)
  }, done)
  return () => { stopStore(); stopPlan?.() }
}
const plan = (d?: any) => ({ sub: d?.plan ? { plan: d.plan, status: d.status, endsAt: d.endsAt } : null, suspended: !!d?.suspended })
const owners: Record<string, string> = {} // business slug -> user id
/** Plans are changed only by the server. */
export async function billing(slug: string, body: { action: string; plan?: string; reference?: string }) {
  const r = await fetch('/api/subscription', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await auth!.currentUser!.getIdToken()) }, body: JSON.stringify({ ...body, target: owners[slug] }) })
  const d = await r.json().catch(() => ({ error: 'The payment server is not running' }))
  if (!r.ok) throw new Error(d.error)
  put(slug, () => plan(d))
}
export async function loadBiz(uid: string) {
  const saved = (await getDoc(doc(db!, 'businesses', uid))).data() as Biz | undefined
  const sub = saved && plan((await getDoc(doc(db!, 'subscriptions', uid))).data())
  if (saved) useStore.setState((s) => ({ accounts: { ...s.accounts, [saved.slug]: { ...saved, ...sub, messages: s.accounts[saved.slug]?.messages } }, me: saved.slug }))
  return saved
}
export const isAdmin = async (uid: string) => !!db && (await getDoc(doc(db, 'admins', uid))).exists()

if (auth && db) {
  let stops: (() => void)[] = [], timer = 0, attached = ''
  const attach = (slug: string, uid: string) => {
    if (attached === slug) return
    attached = slug
    stops.push(onSnapshot(collection(db, 'stores', slug, 'orders'), (snap) => put(slug, (x) => ({ orders: [...snap.docs.map((d) => d.data() as Order).filter((o) => !x.orders.some((y) => y.ref === o.ref)), ...x.orders] })), failed))
    stops.push(listen(slug, messages(slug), 'business'))
    stops.push(onSnapshot(doc(db, 'subscriptions', uid), (p) => put(slug, () => plan(p.data())), failed))
  }
  const ready = () => useStore.setState({ ready: true })
  onAuthStateChanged(auth, async (u) => {
    stops.forEach((s) => s()); stops = []; attached = ''
    if (!u || u.isAnonymous) return ready()
    stops.push(onSnapshot(collection(db, 'notices'), (snap) => useStore.setState({ notices: snap.docs.map((d) => d.data() as Notice).sort((a, b) => b.at - a.at) }), failed))
    if (await isAdmin(u.uid)) {
      useStore.setState({ admin: true, me: null, accounts: {} })
      const watched = new Set<string>()
      let plans: Record<string, any> = {}, paid: any[] = []
      const apply = () => Object.entries(owners).forEach(([slug, id]) => put(slug, () => ({ ...plan(plans[id]), payments: paid.filter((p) => p.uid === id) })))
      stops.push(onSnapshot(collection(db, 'subscriptions'), (q) => { plans = Object.fromEntries(q.docs.map((d) => [d.id, d.data()])); apply() }, failed))
      stops.push(onSnapshot(collection(db, 'payments'), (q) => { paid = q.docs.map((d) => d.data()); apply() }, failed))
      stops.push(onSnapshot(collection(db, 'businesses'), (snap) => { snap.docs.forEach((d) => {
        const b = d.data() as Biz
        owners[b.slug] = d.id
        useStore.setState((s) => ({ accounts: { ...s.accounts, [b.slug]: { ...b, messages: s.accounts[b.slug]?.messages } } }))
        if (!watched.has(b.slug)) { watched.add(b.slug); stops.push(listen(b.slug, query(messages(b.slug), where('thread', '==', 'admin')), 'admin')) }
      }); apply() }, failed))
      return ready()
    }
    const b = await loadBiz(u.uid)
    if (b) attach(b.slug, u.uid)
    ready()
  })
  useStore.subscribe((s, prev) => {
    if ((prev.me && !s.me && !s.admin) || (prev.admin && !s.admin)) { signOut(auth); return }
    const u = auth.currentUser, b = s.me ? s.accounts[s.me] : null
    if (!u || !b || b.email.toLowerCase() !== u.email?.toLowerCase() || prev.accounts[b.slug] === b) return
    clearTimeout(timer)
    timer = window.setTimeout(async () => {
      const { password, messages: chat, ...safe } = b
      const pub = { owner: u.uid, name: b.name, slug: b.slug, accent: b.accent, logo: b.logo, banner: b.banner ?? '', whatsapp: b.whatsapp, bank: b.bank ?? null, products: b.products.filter((p) => p.published) }
      try {
        await setDoc(doc(db, 'businesses', u.uid), clean({ ...safe, password: '' }))
        await setDoc(doc(db, 'stores', b.slug), clean(pub))
        attach(b.slug, u.uid)
      } catch (x) { failed(x) }
    }, 800)
  })
}
