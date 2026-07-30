/**
 * Auth message and validation tests — planner.md Slice 2, Steps 2.4 and 2.6.
 * The contract under test: a learner never sees a provider code or a raw error.
 */

import { describe, expect, it } from 'vitest'

import {
  authErrorMessage,
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validatePassword,
} from './authErrors'
import { safeNext } from './LoginPage'

import type { AuthError } from '@supabase/auth-js'

const authError = (code: string, extra: Partial<AuthError> = {}): AuthError =>
  ({
    name: 'AuthApiError',
    message: `raw provider text for ${code}`,
    status: 400,
    code,
    ...extra,
  }) as AuthError

describe('authErrorMessage', () => {
  it('explains the missing configuration when there is no client', () => {
    expect(authErrorMessage(null)).toMatch(/not configured/i)
  })

  it('maps known provider codes to plain language', () => {
    expect(authErrorMessage(authError('invalid_credentials'))).toBe(
      'That email and password combination does not match an account.',
    )
    expect(authErrorMessage(authError('email_not_confirmed'))).toMatch(/confirm your email/i)
    expect(authErrorMessage(authError('email_exists'))).toMatch(/already exists/i)
    expect(authErrorMessage(authError('over_request_rate_limit'))).toMatch(/wait a minute/i)
  })

  it('names the network as the cause when the request never landed', () => {
    const offline = authError('unknown', { name: 'AuthRetryableFetchError', status: 0 })
    expect(authErrorMessage(offline)).toMatch(/check your connection/i)
  })

  it('never leaks the provider code or raw message', () => {
    const codes = [
      'invalid_credentials',
      'weak_password',
      'otp_expired',
      'something_we_never_mapped',
    ]
    for (const code of codes) {
      const message = authErrorMessage(authError(code))
      expect(message).not.toContain(code)
      expect(message).not.toContain('raw provider text')
      expect(message.endsWith('.')).toBe(true)
    }
  })
})

describe('validatePassword', () => {
  it('rejects anything under the minimum', () => {
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH - 1))).toMatch(/at least/i)
  })

  it('accepts the minimum length', () => {
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH))).toBeNull()
  })
})

describe('validateEmail', () => {
  it('accepts an ordinary address', () => {
    expect(validateEmail('learner@lumora.app')).toBeNull()
  })

  it('rejects addresses with no domain, no user, or whitespace', () => {
    for (const bad of ['learner', 'learner@', '@lumora.app', 'a b@lumora.app', 'a@b']) {
      expect(validateEmail(bad)).toBe('Enter a valid email address.')
    }
  })
})

describe('safeNext', () => {
  it('keeps an in-app path', () => {
    expect(safeNext('/analytics')).toBe('/analytics')
    expect(safeNext('/learn/abc?tab=1')).toBe('/learn/abc?tab=1')
  })

  it('refuses to become an open redirect', () => {
    expect(safeNext('//evil.example')).toBe('/dashboard')
    expect(safeNext('https://evil.example')).toBe('/dashboard')
    expect(safeNext(null)).toBe('/dashboard')
  })
})
