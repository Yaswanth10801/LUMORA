import '@lumora/ui/styles.css'
import './styles/dashboard.css'
import './styles/app.css'
import './styles/layouts.css'
import './styles/lesson.css'
import './styles/workspace.css'
import './styles/tutor.css'
import './styles/roadmap-new.css'
import './features/analytics/analytics.css'

import { AmbientBackground } from '@lumora/ui'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'

import { AppProviders } from './app/providers'
import { router } from './app/router'
import { ScrollVideoBackground } from './components/ScrollVideoBackground'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('#root not found')

createRoot(rootEl).render(
  <StrictMode>
    <AppProviders>
      <ScrollVideoBackground />
      <AmbientBackground />
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
