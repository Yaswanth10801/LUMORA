import { Spinner } from '@lumora/ui'
import { useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { useAuth } from './AuthProvider'
import { AuthShell, FormError } from './AuthShell'
import { safeNext } from './LoginPage'

/**
 * Where Google (and the email confirmation link) sends the user back to.
 *
 * The Supabase client has already exchanged the `?code=` for a session by the
 * time this mounts, so all this screen does is wait for the session to settle
 * and then forward — to onboarding for a new learner, or to their intended
 * destination for a returning one.
 */
export function AuthCallbackPage() {
  const { user, isLoading } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const failure = params.get('error_description') ?? params.get('error')
  const next = safeNext(params.get('next'))

  useEffect(() => {
    if (isLoading || failure !== null || user === null) return
    void navigate(next, { replace: true })
  }, [isLoading, failure, user, next, navigate])

  if (failure !== null) {
    return (
      <AuthShell
        title="Sign-in didn't complete"
        subtitle="Nothing was changed on your account. You can try again."
        footer={<Link to="/login">Back to sign in</Link>}
      >
        <FormError message="We couldn't finish signing you in with that provider." />
      </AuthShell>
    )
  }

  if (!isLoading && user === null) {
    return (
      <AuthShell
        title="That sign-in link has expired"
        subtitle="Links can only be used once, and only in the browser that opened them."
        footer={<Link to="/login">Back to sign in</Link>}
      >
        <Link className="btn btn--primary btn--lg" to="/login">
          Try again
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Finishing sign-in" subtitle="One moment — setting up your session.">
      <div className="auth-page__pending">
        <Spinner />
      </div>
    </AuthShell>
  )
}
