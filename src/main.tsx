import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './tokens.css'
import './app.css'
import './theme.css'
try { document.documentElement.dataset.theme = localStorage.getItem('abn-theme') ?? 'light' } catch {}
import App from './App'
createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>)
