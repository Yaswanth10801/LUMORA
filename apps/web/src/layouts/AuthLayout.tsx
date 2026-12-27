import { Outlet } from 'react-router-dom'

export function AuthLayout() {
  return (
    <main className="auth-layout">
      <section className="auth-layout__card">
        <Outlet />
      </section>
      <aside className="auth-layout__brand" aria-label="Lumora">
        <div className="auth-layout__brand-inner">
          <span className="auth-layout__eyebrow">Lumora</span>
          <p className="auth-layout__headline">
            <span className="auth-layout__line">Learn with confidence.</span>
            <span className="auth-layout__line auth-layout__line--muted">Grow with evidence.</span>
          </p>
        </div>
      </aside>
    </main>
  )
}
