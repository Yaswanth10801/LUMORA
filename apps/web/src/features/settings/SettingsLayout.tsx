import { NavLink, Outlet } from 'react-router-dom'

const TABS = [
  { to: '/settings/profile', label: 'Profile' },
  { to: '/settings/account', label: 'Account' },
  { to: '/settings/appearance', label: 'Appearance' },
  { to: '/settings/notifications', label: 'Notifications' },
] as const

export function SettingsLayout() {
  return (
    <div className="settings">
      <header className="settings__head">
        <h1 className="text-h2">Settings</h1>
        <p>Manage your profile, account, and how Lumora looks and reaches you.</p>
      </header>

      <nav className="settings__tabs" aria-label="Settings sections">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => `settings__tab${isActive ? ' is-active' : ''}`}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  )
}
