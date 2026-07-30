import { Button, FormField, Input } from '@lumora/ui'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { PASSWORD_MIN_LENGTH, validateEmail, validatePassword } from './authErrors'
import { useAuth } from './AuthProvider'
import { AuthShell, FormError, GoogleMark } from './AuthShell'

export function SignupPage() {
  const { signUp, signInWithGoogle, isConfigured } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.SyntheticEvent) => {
    event.preventDefault()
    setFormError(null)

    const next: typeof errors = {}
    if (name.trim() === '') next.name = 'Tell us what to call you.'
    const emailProblem = validateEmail(email)
    if (emailProblem !== null) next.email = emailProblem
    const passwordProblem = validatePassword(password)
    if (passwordProblem !== null) next.password = passwordProblem
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    const result = await signUp(email, password, name.trim())
    setBusy(false)

    if (result.ok) {
      // The account exists but is unverified — send them to the inbox screen.
      void navigate(`/verify-email?email=${encodeURIComponent(email)}`, { replace: true })
    } else {
      setFormError(result.message ?? 'Sign-up failed.')
    }
  }

  const google = async () => {
    setFormError(null)
    setBusy(true)
    const result = await signInWithGoogle('/onboarding')
    if (!result.ok) {
      setBusy(false)
      setFormError(result.message ?? 'Google sign-in failed.')
    }
  }

  return (
    <AuthShell
      title="Create your Lumora account"
      subtitle="Free to start. No card needed."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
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
        <FormField label="Your name" error={errors.name}>
          <Input
            name="name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value)
            }}
          />
        </FormField>

        <FormField label="Email" error={errors.email}>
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

        <FormField
          label="Password"
          error={errors.password}
          helper={`At least ${String(PASSWORD_MIN_LENGTH)} characters.`}
        >
          <Input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
            }}
          />
        </FormField>

        <Button type="submit" size="lg" loading={busy} disabled={!isConfigured}>
          Start learning free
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
        Sign up with Google
      </Button>

      <p className="auth-page__legal">
        By continuing you agree to our <Link to="/legal/terms">Terms</Link> and{' '}
        <Link to="/legal/privacy">Privacy Policy</Link>.
      </p>
    </AuthShell>
  )
}
