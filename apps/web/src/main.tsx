import '@lumora/ui/styles.css'
import './styles/dashboard.css'

import { AmbientBackground, ThemeProvider, ToastProvider } from '@lumora/ui'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { DashboardPage } from './pages/DashboardPage'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('#root not found')

createRoot(rootEl).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AmbientBackground />
        <DashboardPage />
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
