import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Route window.print() to Android PrintManager inside native APK WebView
const nativeBridge = (window as unknown as { RivaatAndroid?: { printPage?: () => void } }).RivaatAndroid;
if (nativeBridge?.printPage) {
  window.print = () => nativeBridge.printPage?.();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
