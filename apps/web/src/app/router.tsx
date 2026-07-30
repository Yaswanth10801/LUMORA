import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'

import { MarketingLayout } from '../layouts/MarketingLayout'
import { LandingPage } from '../pages/LandingPage'

import { ProtectedRoute } from './ProtectedRoute'
import { RouteSkeleton } from './RouteSkeleton'

/**
 * Route-level code splitting (`planner.md` Step 15.5).
 *
 * A first-time visitor lands on `/` and should not pay for the signed-in
 * shell, the settings panels, or the onboarding wizard. `MarketingLayout` and
 * `LandingPage` stay in the entry chunk — lazy-loading the page you arrive on
 * only adds a round trip — and everything else is fetched on demand.
 *
 * `React.lazy` wants a default export and every page here is a named one, hence
 * the `.then()` on each import. The four `RoutePages` entries share one chunk.
 */
const MarketingSimplePage = lazy(() =>
  import('../pages/RoutePages').then((m) => ({ default: m.SimplePage })),
)
const NotFoundPage = lazy(() =>
  import('../pages/RoutePages').then((m) => ({ default: m.NotFoundPage })),
)
const RoadmapDetailPage = lazy(() =>
  import('../pages/RoutePages').then((m) => ({ default: m.RoadmapDetailPage })),
)
const ShellPage = lazy(() => import('../pages/RoutePages').then((m) => ({ default: m.ShellPage })))

const AuthLayout = lazy(() =>
  import('../layouts/AuthLayout').then((m) => ({ default: m.AuthLayout })),
)
const LoginPage = lazy(() =>
  import('../features/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const SignupPage = lazy(() =>
  import('../features/auth/SignupPage').then((m) => ({ default: m.SignupPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('../features/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPage = lazy(() =>
  import('../features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)
const AuthCallbackPage = lazy(() =>
  import('../features/auth/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage })),
)
const VerifyEmailPage = lazy(() =>
  import('../features/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
)

const OnboardingWizard = lazy(() =>
  import('../features/onboarding/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard })),
)

const AppLayout = lazy(() => import('../layouts/AppLayout').then((m) => ({ default: m.AppLayout })))
const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const SettingsLayout = lazy(() =>
  import('../features/settings/SettingsLayout').then((m) => ({ default: m.SettingsLayout })),
)
const ProfileSettingsPage = lazy(() =>
  import('../features/settings/ProfileSettingsPage').then((m) => ({
    default: m.ProfileSettingsPage,
  })),
)
const AccountSettingsPage = lazy(() =>
  import('../features/settings/AccountSettingsPage').then((m) => ({
    default: m.AccountSettingsPage,
  })),
)
const AppearanceSettingsPage = lazy(() =>
  import('../features/settings/AppearanceSettingsPage').then((m) => ({
    default: m.AppearanceSettingsPage,
  })),
)
const NotificationSettingsPage = lazy(() =>
  import('../features/settings/NotificationSettingsPage').then((m) => ({
    default: m.NotificationSettingsPage,
  })),
)

/**
 * One boundary per route rather than one around the whole tree: a chunk that is
 * still in flight should only blank out the page it belongs to, and the shell
 * around it (sidebar, top bar) stays on screen while a child chunk arrives.
 */
const split = (element: ReactNode) => <Suspense fallback={<RouteSkeleton />}>{element}</Suspense>

const protectedElement = (element: ReactNode) => <ProtectedRoute>{element}</ProtectedRoute>

export const router = createBrowserRouter([
  {
    element: <MarketingLayout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/pricing', element: split(<MarketingSimplePage title="Pricing" />) },
      { path: '/legal/terms', element: split(<MarketingSimplePage title="Terms of service" />) },
      { path: '/legal/privacy', element: split(<MarketingSimplePage title="Privacy policy" />) },
    ],
  },
  {
    element: split(<AuthLayout />),
    children: [
      { path: '/login', element: split(<LoginPage />) },
      { path: '/signup', element: split(<SignupPage />) },
      { path: '/forgot-password', element: split(<ForgotPasswordPage />) },
      { path: '/reset-password', element: split(<ResetPasswordPage />) },
      { path: '/auth/callback', element: split(<AuthCallbackPage />) },
      { path: '/verify-email', element: split(<VerifyEmailPage />) },
    ],
  },
  {
    // The wizard carries its own chrome and must not require onboarding, or the
    // route that collects the answers would redirect to itself.
    path: '/onboarding',
    element: (
      <ProtectedRoute requireOnboarded={false}>{split(<OnboardingWizard />)}</ProtectedRoute>
    ),
  },
  {
    element: protectedElement(split(<AppLayout />)),
    children: [
      { path: '/dashboard', element: split(<DashboardPage />) },
      { path: '/learn', element: split(<ShellPage path="/learn" />) },
      { path: '/learn/:roadmapId', element: split(<RoadmapDetailPage />) },
      { path: '/tutor', element: split(<ShellPage path="/tutor" />) },
      { path: '/workspace', element: split(<ShellPage path="/workspace" />) },
      { path: '/analytics', element: split(<ShellPage path="/analytics" />) },
      {
        element: split(<SettingsLayout />),
        children: [
          { path: '/settings/profile', element: split(<ProfileSettingsPage />) },
          { path: '/settings/account', element: split(<AccountSettingsPage />) },
          { path: '/settings/appearance', element: split(<AppearanceSettingsPage />) },
          { path: '/settings/notifications', element: split(<NotificationSettingsPage />) },
        ],
      },
    ],
  },
  { path: '*', element: split(<NotFoundPage />) },
])
