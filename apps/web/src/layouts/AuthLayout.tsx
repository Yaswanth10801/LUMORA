import { Outlet } from 'react-router-dom'

export function AuthLayout() {
  return (
    <main className="auth-layout">
      <section className="auth-layout__card">
        <Outlet />
      </section>
      <aside className="auth-layout__brand">
        Learn with confidence.
        <br />
        Grow with evidence.
      </aside>
    </main>
  )
}
