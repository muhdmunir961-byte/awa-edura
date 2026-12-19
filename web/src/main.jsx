import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { installButtonRipple } from './lib/buttonRipple'
import { installAutoUpdate } from './lib/autoUpdate'
import { installZoomLock } from './lib/zoom'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Tactile ripple on every .btn (one listener for the whole app).
installButtonRipple()

// Soft auto-update: a new deploy refreshes idle tabs by itself.
window.__EDURA_BUILD__ = __EDURA_BUILD__
installAutoUpdate()
installZoomLock()

// PWA: register the service worker in production only (dev keeps HMR clean).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
