import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/ui/Toast'
import { AuthProvider } from './features/auth/AuthContext'
import { MotionPreferencesProvider } from './components/ui/MotionPreferences'
import { applyCachedCatalog, refreshCatalog } from './services/siteCatalogService'
import './index.css'

function renderApp() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <MotionPreferencesProvider>
              <App />
            </MotionPreferencesProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}

applyCachedCatalog()
refreshCatalog().finally(renderApp)
