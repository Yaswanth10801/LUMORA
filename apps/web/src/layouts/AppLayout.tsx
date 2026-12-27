import { Avatar, DropdownMenu, Icon, StreakFlame, useTheme, type MenuItem } from '@lumora/ui'
import {
  BarChart3,
  Bell,
  BookOpen,
  GitFork,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { CommandPalette } from '../components/CommandPalette'
import { useAuth } from '../features/auth/AuthProvider'
import { analyticsService } from '../services/analytics.service'

const NAVIGATION = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/skills', label: 'Skill Graph', icon: GitFork },
  { to: '/tutor', label: 'Tutor', icon: Sparkles },
  { to: '/workspace', label: 'Workspace', icon: NotebookPen },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
] as const

const MOBILE_TABS = NAVIGATION.slice(0, 4)

export function AppLayout() {
  const { resolved, setMode } = useTheme()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [navigationOpen, setNavigationOpen] = useState(false)
  const [streakDays, setStreakDays] = useState(0)

  useEffect(() => {
    if (!user?.id) {
      setStreakDays(0)
      return
    }
    let active = true
    const loadStreak = () => {
      void analyticsService
        .getDashboard()
        .then((dash) => {
          if (active) setStreakDays(dash.today.currentStreak)
        })
        .catch(() => undefined)
    }
    loadStreak()
    window.addEventListener('lumora:analytics-updated', loadStreak)
    window.addEventListener('focus', loadStreak)
    return () => {
      active = false
      window.removeEventListener('lumora:analytics-updated', loadStreak)
      window.removeEventListener('focus', loadStreak)
    }
  }, [user?.id])

  // ⌘K / Ctrl+K keyboard shortcut anywhere in the app
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const logOut = () => {
    void navigate('/', { replace: true })
    void signOut()
  }

  const accountMenu: MenuItem[] = [
    { type: 'label', label: user?.email ?? 'Signed in' },
    {
      label: 'Profile',
      icon: User,
      onSelect: () => {
        void navigate('/settings/profile')
      },
    },
    {
      label: 'Settings',
      icon: Settings,
      onSelect: () => {
        void navigate('/settings/account')
      },
    },
    { type: 'separator' },
    { label: 'Log out', icon: LogOut, danger: true, onSelect: logOut },
  ]

  return (
    <div className="app-layout-island-mode">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      {/* Dynamic Island Floating Header Bar */}
      <header className="dynamic-island-nav">
        <div className="dynamic-island-pill">
          {/* Brand Logo & Title */}
          <NavLink to="/dashboard" className="island-brand">
            <div className="island-logo-wrapper">
              <img
                src="/lumora-mark-96.webp"
                alt="Lumora"
                width="24"
                height="24"
                className="island-logo"
              />
            </div>
            <span className="island-brand-text">Lumora</span>
          </NavLink>

          <div className="island-divider island-divider--navigation" />

          {/* Navigation Links */}
          <nav
            id="app-navigation"
            className={`island-links${navigationOpen ? ' is-open' : ''}`}
            aria-label="Main navigation"
          >
            {NAVIGATION.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `island-link${isActive ? ' is-active' : ''}`}
                onClick={() => {
                  setNavigationOpen(false)
                }}
              >
                <Icon icon={item.icon} size="sm" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="island-divider island-divider--actions" />

          {/* Right Action Icons */}
          <div className="island-actions">
            {/* Search Trigger */}
            <button
              type="button"
              className="island-action-btn island-search-btn"
              aria-label="Search Lumora"
              onClick={() => {
                setPaletteOpen(true)
              }}
              title="Search (⌘K)"
            >
              <Icon icon={Search} size="sm" />
              <kbd className="island-kbd">⌘K</kbd>
            </button>

            {/* Streak Counter */}
            <div className="island-streak-wrap">
              <StreakFlame days={streakDays} className="island-streak" />
            </div>

            {/* Notifications */}
            <button
              type="button"
              className="island-action-btn island-notifications-btn"
              aria-label="Notification settings"
              title="Notifications"
              onClick={() => {
                void navigate('/settings/notifications')
              }}
            >
              <Icon icon={Bell} size="sm" />
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              className="island-action-btn"
              aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => {
                setMode(resolved === 'dark' ? 'light' : 'dark')
              }}
            >
              <Icon icon={resolved === 'dark' ? Sun : Moon} size="sm" />
            </button>

            {/* User Profile Avatar Menu */}
            <DropdownMenu
              align="end"
              items={accountMenu}
              trigger={(props) => (
                <button {...props} className="island-avatar-trigger" aria-label="Account menu">
                  <Avatar
                    name={user?.name ?? 'Learner'}
                    {...(user?.avatarUrl != null ? { src: user.avatarUrl } : {})}
                    size="sm"
                  />
                </button>
              )}
            />
            <button
              type="button"
              className="island-action-btn island-menu-btn"
              aria-label={navigationOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-controls="app-navigation"
              aria-expanded={navigationOpen}
              onClick={() => {
                setNavigationOpen((open) => !open)
              }}
            >
              <Icon icon={navigationOpen ? X : Menu} size="sm" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Viewport Container */}
      <main className="app-main-viewport" id="main-content">
        <Outlet />
      </main>

      {/* Mobile Tab Bar */}
      <nav className="app-tabbar" aria-label="Mobile navigation">
        {MOBILE_TABS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `app-tab${isActive ? ' is-active' : ''}`}
          >
            <Icon icon={item.icon} size="sm" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => {
          setPaletteOpen(false)
        }}
      />
    </div>
  )
}
