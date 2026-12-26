import { createRoot } from 'react-dom/client'
import App from './App'
import { init } from './state'
import './style.css'
init()
createRoot(document.getElementById('root')!).render(<App />)
