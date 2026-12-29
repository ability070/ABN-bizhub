import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { auth } from './firebase'
import { useStore } from './store'
import { Login, ChoosePlan, Forgot } from './auth'
import Seller from './seller'
import Shop from './shop'
import { Home } from './home'
import { Toasts } from './toast'
import Admin, { AdminLogin, AdminPage } from './admin'
export default function App() {
  const { me, accounts, ready } = useStore(), { pathname } = useLocation()
  const biz = me ? accounts[me] : null
  if (!auth) return <main className="wrap"><h1>Firebase is not set up</h1><p>Add the VITE_FIREBASE values to your environment and restart.</p></main>
  if (!ready && /^\/(app|admin|choose-plan)/.test(pathname)) return <main className="wrap"><p role="status">Loading your account</p></main>
  return <>
    <Toasts />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Login register />} />
      <Route path="/forgot-password" element={<Forgot />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<Admin />} />
      {(['inbox', 'updates', 'training'] as const).map((p) => <Route key={p} path={'/admin/' + p} element={<AdminPage key={p} page={p} />} />)}
      <Route path="/admin/businesses/:id" element={<Admin />} />
      <Route path="/choose-plan" element={biz ? <ChoosePlan biz={biz} /> : <Navigate to="/login" />} />
      <Route path="/app/*" element={!biz ? <Navigate to="/login" /> : !biz.sub ? <Navigate to="/choose-plan" /> : <Seller biz={biz} />} />
      <Route path="/s/:slug/*" element={<Shop />} />
      <Route path="*" element={<main className="wrap"><h1>This stall is empty.</h1><Link to="/">Back to ABN BizHub</Link></main>} />
    </Routes>
  </>
}
