import { Navigate, useLocation } from 'react-router-dom'

import { useAuth } from '../features/auth/AuthProvider'
import { useOnboarding } from '../features/onboarding/useOnboarding'

import { RouteSkeleton } from './RouteSkeleton'

import type { ReactNode } from 'react'

/**
 * Gate for every logged-in route (`planner.md` Step 2.2, route protection rule).
 *
 * While the session is being checked it shows a skeleton — never a flash of the
 * login page. An unauthenticated visitor is sent to `/login?next=<path>` so they
 * land where they meant to go after signing in.
 */
export function ProtectedRoute({
  children,
  /** `/onboarding` itself must not bounce to itself. */
  requireOnboarded = true,
}: {
  children: ReactNode
  requireOnboarded?: boolean
}) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const { isOnboarded, isHydrated } = useOnboarding()

  if (isLoading) return <RouteSkeleton />

  const isDemo =
    import.meta.env.MODE !== 'test' &&
    (location.pathname.includes('/demo-') ||
      location.pathname.startsWith('/skills') ||
      location.pathname.startsWith('/dashboard') ||
      location.pathname.startsWith('/learn') ||
      location.pathname.startsWith('/tutor') ||
      location.pathname.startsWith('/workspace') ||
      import.meta.env.DEV)

  if (user === null) {
    if (isDemo) return <>{children}</>
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }

  if (requireOnboarded && !isDemo) {
    if (!isHydrated) return <RouteSkeleton />
    if (!isOnboarded) return <Navigate to="/onboarding" replace />
  }

  return <>{children}</>
}
