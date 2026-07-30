/**
 * Route protection tests — planner.md Slice 2, Step 2.2 ("route protection
 * rule") and acceptance tests 5 and 6.
 */

import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ProtectedRoute } from './ProtectedRoute'

const auth = { user: null as { id: string } | null, isLoading: false }
const onboarding = { isOnboarded: false, isHydrated: true }

vi.mock('../features/auth/AuthProvider', () => ({
  useAuth: () => auth,
}))

vi.mock('../features/onboarding/useOnboarding', () => ({
  useOnboarding: () => onboarding,
}))

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderAt(path: string, requireOnboarded = true) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <Routes>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requireOnboarded={requireOnboarded}>
              <p>Dashboard content</p>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<p>Sign in to Lumora</p>} />
        <Route path="/onboarding" element={<p>Welcome to Lumora</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  auth.user = null
  auth.isLoading = false
  onboarding.isOnboarded = false
  onboarding.isHydrated = true
})

describe('ProtectedRoute', () => {
  it('shows a skeleton — never the login page — while the session is checked', () => {
    auth.isLoading = true
    renderAt('/dashboard')

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByText('Sign in to Lumora')).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard')
  })

  it('sends a logged-out visitor to login with the intended path attached', () => {
    renderAt('/dashboard?tab=today')

    expect(screen.getByText('Sign in to Lumora')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/login?next=%2Fdashboard%3Ftab%3Dtoday',
    )
  })

  it('sends a signed-in learner who has not onboarded to the wizard', () => {
    auth.user = { id: 'user-1' }
    renderAt('/dashboard')

    expect(screen.getByText('Welcome to Lumora')).toBeInTheDocument()
  })

  it('waits for the onboarding read instead of bouncing to the wizard', () => {
    auth.user = { id: 'user-1' }
    onboarding.isHydrated = false
    renderAt('/dashboard')

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByText('Welcome to Lumora')).not.toBeInTheDocument()
  })

  it('lets the wizard itself through without an onboarding check', () => {
    auth.user = { id: 'user-1' }
    renderAt('/dashboard', false)

    expect(screen.getByText('Dashboard content')).toBeInTheDocument()
  })

  it('renders the page for an onboarded learner', () => {
    auth.user = { id: 'user-1' }
    onboarding.isOnboarded = true
    renderAt('/dashboard')

    expect(screen.getByText('Dashboard content')).toBeInTheDocument()
  })
})
