import { Button, Icon } from '@lumora/ui'
import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useAuth } from './AuthProvider'
import { AuthShell, FormError, FormSuccess } from './AuthShell'

export function VerifyEmailPage() {
  const { resendVerification, isConfigured } = useAuth()
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''

  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const resend = async () => {
    setError(null)
    setBusy(true)
    const result = await resendVerification(email)
    setBusy(false)
    if (result.ok) setSent(true)
    else setError(result.message ?? 'Could not resend the email.')
  }

  return (
    <AuthShell
      title="Check your inbox"
      subtitle={
        email === ''
          ? 'We sent you a confirmation link. Open it to activate your account.'
          : `We sent a confirmation link to ${email}. Open it to activate your account.`
      }
      footer={<Link to="/login">Back to sign in</Link>}
    >
      <div className="auth-page__pending">
        <Icon icon={MailCheck} size="lg" />
      </div>

      {error !== null && <FormError message={error} />}
      {sent && <FormSuccess message="Sent. Give it a minute to arrive." />}

      <p className="auth-page__hint">Nothing there? Check your spam folder, or send it again.</p>

      <Button
        variant="secondary"
        onClick={() => {
          void resend()
        }}
        loading={busy}
        disabled={email === '' || !isConfigured}
      >
        Resend confirmation email
      </Button>
    </AuthShell>
  )
}
