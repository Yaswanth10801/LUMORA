import type { AuthError } from '@supabase/auth-js'

/**
 * Turns a provider error into something a learner can act on.
 *
 * ⚠️ Never render `error.message` from Supabase directly — it leaks provider
 * internals and reads like a stack trace (`AI_FOLLOWER.md` §8, `planner.md`
 * Step 2.6: "Never a code or stack trace").
 */
export function authErrorMessage(error: AuthError | null): string {
  if (error === null) {
    return 'Sign-in is not configured yet. Add your Supabase keys to .env to continue.'
  }

  switch (error.code) {
    case 'invalid_credentials':
      return 'That email and password combination does not match an account.'
    case 'email_not_confirmed':
      return 'Please confirm your email address first — check your inbox for the link.'
    case 'user_already_exists':
    case 'email_exists':
      return 'An account with that email already exists. Try signing in instead.'
    case 'weak_password':
      return 'Please choose a stronger password — at least 8 characters.'
    case 'same_password':
      return 'That is already your current password. Choose a different one.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a minute and try again.'
    case 'validation_failed':
      return 'Please check the details you entered.'
    case 'provider_disabled':
      return 'That sign-in method is not enabled yet.'
    case 'session_expired':
    case 'refresh_token_not_found':
      return 'Your session has expired. Please sign in again.'
    case 'otp_expired':
      return 'That link has expired. Request a new one.'
    default:
      break
  }

  if (error.status === 0 || error.name === 'AuthRetryableFetchError') {
    return "We couldn't reach Lumora. Check your connection and try again."
  }

  return 'Something went wrong. Please try again.'
}

/** Client-side password rule, matched to the Supabase project minimum. */
export const PASSWORD_MIN_LENGTH = 8

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${String(PASSWORD_MIN_LENGTH)} characters.`
  }
  return null
}

export function validateEmail(email: string): string | null {
  // Deliberately permissive: the server is the real authority on deliverability.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.'
  return null
}
