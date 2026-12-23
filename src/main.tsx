import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { capturePage } from '@/platform'
import './index.css'

// Before React renders or the theme is applied, so downloaded copies start clean.
capturePage()

// PROTOTYPE: ?variant= shows the Comparison prototype instead of the app. Dev server only.
const Prototype =
  import.meta.env.DEV && new URLSearchParams(location.search).has('variant')
    ? lazy(() =>
        import('@/prototype/comparison/PrototypeComparison').then((m) => ({
          default: m.PrototypeComparison,
        })),
      )
    : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {Prototype ? (
      <Suspense>
        <Prototype />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
