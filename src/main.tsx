import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { LanguageProvider } from './i18n/LanguageContext'

// Route window.print() to Android PrintManager inside native APK WebView
const nativeBridge = (window as unknown as { RivaatAndroid?: { printPage?: () => void } }).RivaatAndroid;
if (nativeBridge?.printPage) {
  window.print = () => nativeBridge.printPage?.();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
)
