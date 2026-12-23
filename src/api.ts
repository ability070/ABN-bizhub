// Typed client for the REST contract (project spec, section 5). NOT wired into the screens yet.
const BASE = import.meta.env.VITE_API_URL ?? ''
let token = ''
export const setToken = (t: string) => { token = t }
async function call<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body ? JSON.stringify(body) : undefined })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return (res.status === 204 ? undefined : await res.json()) as T
}
export const api = {
  register: (b: { name: string; email: string; password: string; businessName: string }) => call('POST', '/auth/register', b),
  login: (b: { email: string; password: string }) => call('POST', '/auth/login', b),
  business: () => call('GET', '/business'),
  updateBusiness: (b: object) => call('PATCH', '/business', b),
  subscription: () => call('GET', '/subscription'),
  startTrial: (planCode: string) => call('POST', '/subscription/start-trial', { planCode }),
  checkout: (planCode: string) => call<{ accessCode: string; publicKey: string; reference: string }>('POST', '/subscription/checkout', { planCode }),
  verify: (reference: string) => call('POST', '/subscription/verify', { reference }),
  products: () => call('GET', '/products'),
  saveProduct: (b: object, id?: string) => call(id ? 'PATCH' : 'POST', id ? '/products/' + id : '/products', b),
  deleteProduct: (id: string) => call('DELETE', '/products/' + id),
  sales: () => call('GET', '/sales'),
  expenses: () => call('GET', '/expenses'),
  store: (slug: string) => call('GET', '/public/store/' + slug),
  storeCheckout: (slug: string, b: object) => call('POST', `/public/store/${slug}/checkout`, b),
  messages: () => call('GET', '/messages'),
  sendMessage: (thread: string, text: string) => call('POST', '/messages', { thread, text }),
  connectChannel: (channel: string) => call('POST', '/channels/connect', { channel }),
  translate: (text: string, to = 'en') => call('POST', '/translate', { text, to }),
  aiReply: (thread: string) => call('POST', '/ai/reply', { thread }),
  adminMetrics: () => call('GET', '/admin/metrics'),
}
