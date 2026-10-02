import { Button, Icon, useTheme } from '@lumora/ui'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'

import { GlobalAITutorFloating } from '../components/tutor/GlobalAITutorFloating'
import { useAuth } from '../features/auth/AuthProvider'

/** Transparent nav → content → footer (`planner.md` Step 2.3). */
export function MarketingLayout() {
  const { resolved, setMode } = useTheme()
  const { user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="marketing-layout">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="marketing-nav">
        <Link to="/" className="marketing-brand">
          <img
            src="/lumora-mark-96.webp"
            alt=""
            className="marketing-brand__logo"
            width="32"
            height="32"
            decoding="async"
          />
          <span>Lumora</span>
        </Link>

        <nav
          className={`marketing-nav__links${menuOpen ? ' is-open' : ''}`}
          aria-label="Marketing navigation"
        >
          <NavLink
            to="/pricing"
            onClick={() => {
              setMenuOpen(false)
            }}
          >
            Pricing
          </NavLink>
          <a
            href="/#how-it-works"
            onClick={() => {
              setMenuOpen(false)
            }}
          >
            How it works
          </a>
          <a
            href="/#faq"
            onClick={() => {
              setMenuOpen(false)
            }}
          >
            FAQ
          </a>

          {user === null ? (
            <>
              <Link
                to="/login"
                onClick={() => {
                  setMenuOpen(false)
                }}
              >
                Log in
              </Link>
              <Link
                className="btn btn--primary btn--sm"
                to="/signup"
                onClick={() => {
                  setMenuOpen(false)
                }}
              >
                Start free
              </Link>
            </>
          ) : (
            <Link
              className="btn btn--primary btn--sm"
              to="/dashboard"
              onClick={() => {
                setMenuOpen(false)
              }}
            >
              Go to dashboard
            </Link>
          )}
        </nav>

        <div className="marketing-nav__controls">
          <Button
            variant="ghost"
            size="sm"
            aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => {
              setMode(resolved === 'dark' ? 'light' : 'dark')
            }}
            iconStart={<Icon icon={resolved === 'dark' ? Sun : Moon} size="sm" />}
          />
          <Button
            className="marketing-nav__toggle"
            variant="ghost"
            size="sm"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => {
              setMenuOpen(!menuOpen)
            }}
            iconStart={<Icon icon={menuOpen ? X : Menu} size="sm" />}
          />
        </div>
      </header>

      <div id="main-content">
        <Outlet />
      </div>

      <footer className="marketing-footer">
        <p>© 2026 Lumora</p>
        <nav aria-label="Legal">
          <Link to="/legal/privacy">Privacy</Link>
          <Link to="/legal/terms">Terms</Link>
          <Link to="/pricing">Pricing</Link>
        </nav>
      </footer>

      {/* Floating AI Tutor Icon & Dialog */}
      <GlobalAITutorFloating />
    </div>
  )
}
