import { Button, FormField, Input } from '@lumora/ui'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { validateEmail } from './authErrors'
import { useAuth } from './AuthProvider'
import { AuthShell, FormError, FormSuccess } from './AuthShell'

export function ForgotPasswordPage() {
  const { requestPasswordReset, isConfigured } = useAuth()
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.SyntheticEvent) => {
    event.preventDefault()
    setFormError(null)

    const problem = validateEmail(email)
    setFieldError(problem)
    if (problem !== null) return

    setBusy(true)
    const result = await requestPasswordReset(email)
    setBusy(false)

    // ⚠️ Deliberately identical whether or not the address has an account —
    // a different message here is an account-enumeration oracle.
    if (result.ok) setSent(true)
    else setFormError(result.message ?? 'Could not send the reset link.')
  }

  if (sent) {
    return (
      <AuthShell
        title="Check your inbox"
        subtitle={`If an account exists for ${email}, a reset link is on its way. The link expires in one hour.`}
        footer={<Link to="/login">Back to sign in</Link>}
      >
        <FormSuccess message="Reset link sent." />
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={<Link to="/login">Back to sign in</Link>}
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

        <Button type="submit" size="lg" loading={busy} disabled={!isConfigured}>
          Send reset link
        </Button>
      </form>
    </AuthShell>
  )
}
