import {
  Avatar,
  Breadcrumb,
  Button,
  Drawer,
  DropdownMenu,
  Icon,
  StreakFlame,
  Tooltip,
  useTheme,
  type BreadcrumbItem,
  type MenuItem,
} from '@lumora/ui'
import {
  BarChart3,
  Bell,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { CommandPalette } from '../components/CommandPalette'
import { useAuth } from '../features/auth/AuthProvider'
import { parseBoolean, usePersistentState } from '../hooks/usePersistentState'

const NAVIGATION = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/tutor', label: 'Tutor', icon: Sparkles },
  { to: '/workspace', label: 'Workspace', icon: NotebookPen },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
] as const

/** The four sections that get a bottom tab on mobile. */
const MOBILE_TABS = NAVIGATION.slice(0, 4)

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  learn: 'Learn',
  tutor: 'Tutor',
  workspace: 'Workspace',
  analytics: 'Analytics',
  settings: 'Settings',
  profile: 'Profile',
  account: 'Account',
  appearance: 'Appearance',
  notifications: 'Notifications',
}

function breadcrumbsFor(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split('/').filter((segment) => segment !== '')
  return segments.map((segment, index) => {
    const label = SEGMENT_LABELS[segment] ?? segment
    const href = `/${segments.slice(0, index + 1).join('/')}`
    // The last crumb is the current page, so it gets no link.
    return index === segments.length - 1 ? { label } : { label, href }
  })
}

/**
 * The signed-in shell (`planner.md` Step 2.3).
 *
 * Sidebar collapses to an icon rail and the choice is persisted; below 768px it
 * becomes a drawer and the four main sections move to a bottom tab bar.
 */
export function AppLayout() {
  const { resolved, setMode } = useTheme()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [collapsed, setCollapsed] = usePersistentState(
    'lumora-sidebar-collapsed',
    false,
    parseBoolean,
  )
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  // ⌘K / Ctrl+K anywhere in the app.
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

  // Navigating on mobile should not leave the drawer hanging open.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const logOut = () => {
    // Leave the protected tree *first*: clearing the session while still on a
    // guarded route makes `ProtectedRoute` bounce through `/login?next=…`.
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

  const navLinks = (onNavigate?: () => void) =>
    NAVIGATION.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onNavigate}
        className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
      >
        <Icon icon={item.icon} />
        <span className="app-nav-link__label">{item.label}</span>
      </NavLink>
    ))

  return (
    <div className={`app-layout${collapsed ? ' is-collapsed' : ''}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className="app-sidebar" aria-label="Main">
        <div className="app-sidebar__top">
          <NavLink to="/dashboard" className="app-sidebar__brand">
            <img
              src="/lumora-mark-96.webp"
              alt=""
              className="app-sidebar__logo"
              width="28"
              height="28"
              decoding="async"
            />
            <span className="app-nav-link__label">Lumora</span>
          </NavLink>
        </div>

        <nav aria-label="Application navigation">{navLinks()}</nav>

        <div className="app-sidebar__bottom">
          <NavLink
            to="/settings/profile"
            className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
          >
            <Icon icon={Settings} />
            <span className="app-nav-link__label">Settings</span>
          </NavLink>

          <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
            <Button
              variant="ghost"
              size="sm"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              onClick={() => {
                setCollapsed(!collapsed)
              }}
              iconStart={<Icon icon={collapsed ? PanelLeftOpen : PanelLeftClose} size="sm" />}
            />
          </Tooltip>
        </div>
      </aside>

      <div className="app-content">
        <header className="app-topbar">
          <div className="app-topbar__left">
            <Button
              className="app-topbar__menu"
              variant="ghost"
              size="sm"
              aria-label="Open navigation"
              onClick={() => {
                setDrawerOpen(true)
              }}
              iconStart={<Icon icon={Menu} size="sm" />}
            />
            <Breadcrumb items={breadcrumbsFor(location.pathname)} />
          </div>

          <div className="app-topbar__actions">
            <Button
              variant="ghost"
              size="sm"
              className="app-topbar__search"
              onClick={() => {
                setPaletteOpen(true)
              }}
              iconStart={<Icon icon={Search} size="sm" />}
            >
              <span className="app-topbar__search-label">Search</span>
              <kbd className="app-topbar__kbd">⌘K</kbd>
            </Button>

            {/* Secondary on a phone: hidden below 768px so the account
                menu still fits on the bar. */}
            <StreakFlame days={12} className="app-topbar__secondary" />

            <Button
              className="app-topbar__secondary"
              variant="ghost"
              size="sm"
              aria-label="Notifications"
              onClick={() => {
                void navigate('/settings/notifications')
              }}
              iconStart={<Icon icon={Bell} size="sm" />}
            />

            <Button
              variant="ghost"
              size="sm"
              aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => {
                setMode(resolved === 'dark' ? 'light' : 'dark')
              }}
              iconStart={<Icon icon={resolved === 'dark' ? Sun : Moon} size="sm" />}
            />

            <DropdownMenu
              align="end"
              items={accountMenu}
              trigger={(props) => (
                <button {...props} className="app-topbar__avatar" aria-label="Account menu">
                  <Avatar
                    name={user?.name ?? 'Learner'}
                    {...(user?.avatarUrl != null ? { src: user.avatarUrl } : {})}
                    size="sm"
                  />
                </button>
              )}
            />
          </div>
        </header>

        <main className="app-main" id="main-content">
          <Outlet />
        </main>

        <nav className="app-tabbar" aria-label="Sections">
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
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false)
        }}
        title="Lumora"
        side="left"
      >
        <nav className="app-drawer-nav" aria-label="Application navigation">
          {navLinks(() => {
            setDrawerOpen(false)
          })}
          <NavLink to="/settings/profile" className="app-nav-link">
            <Icon icon={Settings} />
            <span className="app-nav-link__label">Settings</span>
          </NavLink>
        </nav>
      </Drawer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => {
          setPaletteOpen(false)
        }}
      />
    </div>
  )
}
