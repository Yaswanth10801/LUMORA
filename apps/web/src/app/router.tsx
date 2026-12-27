import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'

import { MarketingLayout } from '../layouts/MarketingLayout'
import { LandingPage } from '../pages/LandingPage'

import { ProtectedRoute } from './ProtectedRoute'
import { RouteSkeleton } from './RouteSkeleton'

const MarketingSimplePage = lazy(() =>
  import('../pages/RoutePages').then((m) => ({ default: m.SimplePage })),
)
const NotFoundPage = lazy(() =>
  import('../pages/RoutePages').then((m) => ({ default: m.NotFoundPage })),
)
const RoadmapDetailPage = lazy(() =>
  import('../features/curriculum/RoadmapDetailPage').then((m) => ({
    default: m.RoadmapDetailPage,
  })),
)

const LearnPage = lazy(() =>
  import('../features/curriculum/LearnPage').then((m) => ({ default: m.LearnPage })),
)
const NewRoadmapPage = lazy(() =>
  import('../features/curriculum/NewRoadmapPage').then((m) => ({ default: m.NewRoadmapPage })),
)
const LearningItemViewPage = lazy(() =>
  import('../features/curriculum/LearningItemViewPage').then((m) => ({
    default: m.LearningItemViewPage,
  })),
)
const SkillGraphPage = lazy(() =>
  import('../features/curriculum/SkillGraphPage').then((m) => ({
    default: m.SkillGraphPage,
  })),
)
const TutorPanel = lazy(() =>
  import('../components/tutor/TutorPanel').then((m) => ({ default: m.TutorPanel })),
)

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

const AnalyticsPage = lazy(() =>
  import('../pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const WorkspacePage = lazy(() =>
  import('../pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage })),
)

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
    path: '/onboarding',
    element: (
      <ProtectedRoute requireOnboarded={false}>{split(<OnboardingWizard />)}</ProtectedRoute>
    ),
  },
  {
    element: protectedElement(split(<AppLayout />)),
    children: [
      { path: '/dashboard', element: split(<DashboardPage />) },
      { path: '/learn', element: split(<LearnPage />) },
      { path: '/learn/new', element: split(<NewRoadmapPage />) },
      { path: '/learn/:roadmapId', element: split(<RoadmapDetailPage />) },
      { path: '/learn/:roadmapId/item/:itemId', element: split(<LearningItemViewPage />) },
      { path: '/skills', element: split(<SkillGraphPage />) },
      { path: '/skills/:roadmapId', element: split(<SkillGraphPage />) },
      { path: '/learn/:roadmapId/skills', element: split(<SkillGraphPage />) },
      { path: '/curriculum/graph', element: split(<SkillGraphPage />) },
      { path: '/curriculum/skills', element: split(<SkillGraphPage />) },
      { path: '/skill-tree', element: split(<SkillGraphPage />) },
      { path: '/tutor', element: split(<TutorPanel />) },
      { path: '/workspace', element: split(<WorkspacePage />) },
      { path: '/analytics', element: split(<AnalyticsPage />) },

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
