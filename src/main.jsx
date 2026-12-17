import { parseRoute } from './router.js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { installStaticDiscoveryApi } from './lib/static-discovery-api.js'

// The deployed site is static: search runs in the browser (see static-discovery-api.js).
if (import.meta.env.VITE_STATIC_API === '1') installStaticDiscoveryApi()

const root = createRoot(document.getElementById('root'))
// Preloaded routes can paint with the header in one layout. On a slow
// connection the normal Suspense fallback still exposes navigation.
async function initialPage(route) {
  if (route.name === 'home') return { Cover: (await import('./components/Cover.jsx')).default }
  if (route.name === 'components') return { Components: (await import('./views/Components.jsx')).default }
  return {}
}
let mounted = false
function mount(initial) {
  if (mounted) return
  mounted = true
  clearTimeout(fallback)
  root.render(<StrictMode><App {...initial} /></StrictMode>)
}
const fallback = setTimeout(mount, 180)
initialPage(parseRoute()).then(mount, () => mount())
