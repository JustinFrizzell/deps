import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { capturePage } from '@/platform'
import './index.css'

// Before React renders or the theme is applied, so downloaded copies start clean.
capturePage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
