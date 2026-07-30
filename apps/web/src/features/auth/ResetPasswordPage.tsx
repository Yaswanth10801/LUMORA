import { Button, FormField, Input, Skeleton } from '@lumora/ui'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { validatePassword } from './authErrors'
import { useAuth } from './AuthProvider'
import { AuthShell, FormError } from './AuthShell'

/**
 * Landing page for the emailed recovery link.
 *
 * The link carries a one-time code that the Supabase client exchanges for a
 * short-lived session before this renders — so "is there a session?" is the
 * same question as "was the link valid?".
 */
export function ResetPasswordPage() {
  const { user, isLoading, updatePassword } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const linkError = params.get('error_description') ?? params.get('error')

  const submit = async (event: React.SyntheticEvent) => {
    event.preventDefault()
    setFormError(null)

    const next: typeof errors = {}
    const problem = validatePassword(password)
    if (problem !== null) next.password = problem
    if (confirm !== password) next.confirm = 'Both passwords must match.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)

    if (result.ok) void navigate('/dashboard', { replace: true })
    else setFormError(result.message ?? 'Could not update your password.')
  }

  if (isLoading) {
    return (
      <AuthShell title="Checking your link">
        <Skeleton shape="rect" height="3rem" />
        <Skeleton shape="rect" height="3rem" />
      </AuthShell>
    )
  }

  if (user === null || linkError !== null) {
    return (
      <AuthShell
        title="That link has expired"
        subtitle="Reset links are valid for one hour, and only in the browser that requested them. Request a fresh one and you'll be straight back in."
        footer={<Link to="/login">Back to sign in</Link>}
      >
        <Link className="btn btn--primary btn--lg" to="/forgot-password">
          Send a new link
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Choose a new password" subtitle={`Signing in as ${user.email}.`}>
      {formError !== null && <FormError message={formError} />}

      <form
        className="auth-form"
        onSubmit={(e) => {
          void submit(e)
        }}
        noValidate
      >
        <FormField label="New password" error={errors.password}>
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

        <FormField label="Confirm new password" error={errors.confirm}>
          <Input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value)
            }}
          />
        </FormField>

        <Button type="submit" size="lg" loading={busy}>
          Update password
        </Button>
      </form>
    </AuthShell>
  )
}
