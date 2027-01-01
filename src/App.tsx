import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Home } from './home'
import { Toasts } from './toast'
// Each of these is downloaded only when someone opens it.
const Account = lazy(() => import('./account'))
const Shop = lazy(() => import('./shop'))
const Loading = () => <main className="wrap"><p role="status">Loading</p></main>
export default function App() {
  return <>
    <Toasts />
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/s/:slug/*" element={<Shop />} />
        <Route path="*" element={<Account />} />
      </Routes>
    </Suspense>
  </>
}
