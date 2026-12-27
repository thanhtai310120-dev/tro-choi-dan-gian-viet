import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { startAutoUpdate } from './lib/autoUpdate'
import { startLobby } from './social/store'
startAutoUpdate()
startLobby()
createRoot(document.getElementById('root')!).render(<App />)
