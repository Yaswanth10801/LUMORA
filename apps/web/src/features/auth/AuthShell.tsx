import { Icon } from '@lumora/ui'
import { AlertCircle, CheckCircle2 } from 'lucide-react'

import type { ReactNode } from 'react'

/** Shared chrome for every auth screen: title, subtitle, form, footer link. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="auth-page">
      <div className="auth-page__head">
        <h1 className="text-h3">{title}</h1>
        {subtitle != null && <p className="auth-page__subtitle">{subtitle}</p>}
      </div>
      {children}
      {footer != null && <p className="auth-page__footer">{footer}</p>}
    </div>
  )
}

/** Form-level error. `role="alert"` so it is announced, not just shown. */
export function FormError({ message }: { message: string }) {
  return (
    <p className="auth-page__alert auth-page__alert--error" role="alert">
      <Icon icon={AlertCircle} size="sm" />
      <span>{message}</span>
    </p>
  )
}

export function FormSuccess({ message }: { message: string }) {
  return (
    <p className="auth-page__alert auth-page__alert--success" role="status">
      <Icon icon={CheckCircle2} size="sm" />
      <span>{message}</span>
    </p>
  )
}

/**
 * Google's brand mark. Its four colours are fixed by Google's sign-in branding
 * guidelines — they are a third-party asset, not Lumora colours, so they must
 * NOT follow the palette swap. Hence the per-line `token-allow` opt-outs.
 */
const GOOGLE_BLUE = '#4285F4' // token-allow: Google brand mark, fixed by Google
const GOOGLE_GREEN = '#34A853' // token-allow: Google brand mark, fixed by Google
const GOOGLE_YELLOW = '#FBBC05' // token-allow: Google brand mark, fixed by Google
const GOOGLE_RED = '#EA4335' // token-allow: Google brand mark, fixed by Google

/** Inline so no network request can delay the sign-in button. */
export function GoogleMark() {
  return (
    <svg className="google-mark" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path
        fill={GOOGLE_BLUE}
        d="M23.06 12.25c0-.85-.08-1.67-.22-2.45H12v4.63h6.19a5.3 5.3 0 0 1-2.3 3.48v2.89h3.72c2.17-2 3.45-4.95 3.45-8.55Z"
      />
      <path
        fill={GOOGLE_GREEN}
        d="M12 24c3.11 0 5.72-1.03 7.61-2.8l-3.72-2.88c-1.03.69-2.35 1.1-3.89 1.1-3 0-5.54-2.02-6.45-4.75H1.72v2.99A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill={GOOGLE_YELLOW}
        d="M5.55 14.67a7.2 7.2 0 0 1 0-4.6V7.09H1.72a11.99 11.99 0 0 0 0 10.57l3.83-2.99Z"
      />
      <path
        fill={GOOGLE_RED}
        d="M12 4.75c1.69 0 3.21.58 4.4 1.72l3.3-3.3C17.71 1.19 15.1 0 12 0 7.4 0 3.42 2.64 1.72 6.49l3.83 3.58C6.46 7.34 9 4.75 12 4.75Z"
      />
    </svg>
  )
}
