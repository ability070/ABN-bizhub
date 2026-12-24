import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { DAY, useStore } from './store'
import { Login, ChoosePlan, Forgot } from './auth'
import Seller from './seller'
import Shop from './shop'
import { Home } from './home'
import { Toasts } from './toast'
import Admin, { AdminLogin, AdminPage } from './admin'
export default function App() {
  const { me, accounts, patch, reset } = useStore()
  const biz = me ? accounts[me] : null
  const travel = (ms: number) => biz?.sub && patch(biz.slug, (b) => ({ sub: { ...b.sub!, status: 'trialing', endsAt: Date.now() + ms } }))
  return <>
    <Toasts />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Login register />} />
      <Route path="/forgot-password" element={<Forgot />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<Admin />} />
      {(['inbox', 'updates', 'training', 'payments'] as const).map((p) => <Route key={p} path={'/admin/' + p} element={<AdminPage key={p} page={p} />} />)}
      <Route path="/admin/businesses/:id" element={<Admin />} />
      <Route path="/choose-plan" element={biz ? <ChoosePlan biz={biz} /> : <Navigate to="/login" />} />
      <Route path="/app/*" element={!biz ? <Navigate to="/login" /> : !biz.sub ? <Navigate to="/choose-plan" /> : <Seller biz={biz} />} />
      <Route path="/s/:slug/*" element={<Shop />} />
      <Route path="*" element={<main className="wrap"><h1>This stall is empty.</h1><Link to="/">Back to ABN BizHub</Link></main>} />
    </Routes>
    <details className="demo card"><summary>Demo controls</summary><div className="row">
      <button className="btn" onClick={() => travel(DAY)}>Trial day 6</button>
      <button className="btn" onClick={() => travel(3 * DAY)}>3 days left</button>
      <button className="btn" onClick={() => travel(-1)}>Trial expired</button>
      <button className="btn" onClick={reset}>Reset demo</button>
    </div></details>
  </>
}
