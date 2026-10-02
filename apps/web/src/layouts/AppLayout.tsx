import { Avatar, DropdownMenu, Icon, StreakFlame, useTheme, type MenuItem } from '@lumora/ui'
import {
  BarChart3,
  Bell,
  BookOpen,
  GitFork,
  LayoutDashboard,
  LogOut,
  Moon,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { CommandPalette } from '../components/CommandPalette'
import { GlobalAITutorFloating } from '../components/tutor/GlobalAITutorFloating'
import { useAuth } from '../features/auth/AuthProvider'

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

          <div className="island-divider hidden md:block" />

          {/* Navigation Links */}
          <nav className="island-links hidden md:flex" aria-label="Main Navigation">
            {NAVIGATION.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `island-link${isActive ? ' is-active' : ''}`}
              >
                <Icon icon={item.icon} size="sm" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="island-divider hidden md:block" />

          {/* Right Action Icons */}
          <div className="island-actions">
            {/* Search Trigger */}
            <button
              type="button"
              className="island-action-btn island-search-btn"
              onClick={() => {
                setPaletteOpen(true)
              }}
              title="Search (⌘K)"
            >
              <Icon icon={Search} size="sm" />
              <kbd className="island-kbd">⌘K</kbd>
            </button>

            {/* Streak Counter */}
            <div className="hidden sm:block">
              <StreakFlame days={12} className="island-streak" />
            </div>

            {/* Notifications */}
            <button
              type="button"
              className="island-action-btn hidden sm:flex"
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
          </div>
        </div>
      </header>

      {/* Main Viewport Container */}
      <main className="app-main-viewport" id="main-content">
        <Outlet />
      </main>

      {/* Mobile Tab Bar */}
      <nav className="app-tabbar md:hidden" aria-label="Mobile Navigation">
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

      {/* Floating AI Tutor Dialog for universal access */}
      <GlobalAITutorFloating />
    </div>
  )
}
