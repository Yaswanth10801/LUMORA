import { Button, FormField, Input } from '@lumora/ui'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { validateEmail } from './authErrors'
import { useAuth } from './AuthProvider'
import { AuthShell, FormError, GoogleMark } from './AuthShell'

/** Only ever redirect inside the app — an open redirect is a phishing vector. */
export function safeNext(raw: string | null): string {
  if (raw === null || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard'
  return raw
}

export function LoginPage() {
  const { signIn, signInWithGoogle, isConfigured } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeNext(params.get('next'))

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.SyntheticEvent) => {
    event.preventDefault()
    setFormError(null)

    const emailProblem = validateEmail(email)
    setFieldError(emailProblem)
    if (emailProblem !== null) return

    setBusy(true)
    const result = await signIn(email, password)
    setBusy(false)

    if (result.ok) void navigate(next, { replace: true })
    else setFormError(result.message ?? 'Sign-in failed.')
  }

  const google = async () => {
    setFormError(null)
    setBusy(true)
    const result = await signInWithGoogle(next)
    // On success the browser leaves for Google; only failures land back here.
    if (!result.ok) {
      setBusy(false)
      setFormError(result.message ?? 'Google sign-in failed.')
    }
  }

  return (
    <AuthShell
      title="Sign in to Lumora"
      subtitle="Pick up exactly where you left off."
      footer={
        <>
          New to Lumora? <Link to="/signup">Create an account</Link>
        </>
      }
    >
      {formError !== null && <FormError message={formError} />}

      <form
        className="auth-form"
        onSubmit={(e) => {
          void submit(e)
        }}
        noValidate
      >
        <FormField label="Email" error={fieldError}>
          <Input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
            }}
          />
        </FormField>

        <FormField label="Password">
          <Input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
            }}
          />
        </FormField>

        <Link className="auth-form__link" to="/forgot-password">
          Forgot your password?
        </Link>

        <Button type="submit" size="lg" loading={busy} disabled={!isConfigured}>
          Sign in
        </Button>
      </form>

      <div className="auth-form__divider">
        <span>or</span>
      </div>

      <Button
        variant="secondary"
        size="lg"
        onClick={() => {
          void google()
        }}
        disabled={busy || !isConfigured}
        iconStart={<GoogleMark />}
      >
        Continue with Google
      </Button>
    </AuthShell>
  )
}
