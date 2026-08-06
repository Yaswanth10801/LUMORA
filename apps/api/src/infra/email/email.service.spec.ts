/**
 * Email tests — planner.md Slice 3, Step 3.8.
 *
 * ⚠️ `resend` is mocked; the templates are rendered for real. That split is the
 * point. Whether Resend's HTTP client works is Resend's test, but whether a
 * reset link survives rendering into HTML is ours — and a broken one is
 * discovered by a user who cannot get back into their account.
 */

import { Logger } from '@nestjs/common'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ExternalServiceError, ValidationError } from '../../common/errors/app-error'
import { loadEnv, resetEnvForTesting } from '../../config/env.config'

import { EmailService } from './email.service'
import { EMAIL_TEMPLATES, type TemplateName } from './templates'

interface SentEmail {
  from: string
  to: string
  subject: string
  html: string
  text: string
}

const sent: SentEmail[] = []
let sendResult: { error: { name: string; message: string } | null } = { error: null }
let sendThrows: Error | undefined

vi.mock('resend', () => ({
  Resend: vi.fn(() => ({
    emails: {
      send: (email: SentEmail) => {
        if (sendThrows !== undefined) return Promise.reject(sendThrows)
        sent.push(email)
        return Promise.resolve(sendResult)
      },
    },
  })),
}))

const TO = 'learner@example.com'

/** Valid variables for every template, so tests can vary one thing at a time. */
const VARIABLES: Record<TemplateName, Record<string, string | number>> = {
  welcome: { name: 'Ada', startUrl: 'https://lumora.app/learn' },
  'verify-email': { verifyUrl: 'https://lumora.app/verify?token=abc' },
  'reset-password': { resetUrl: 'https://lumora.app/reset?token=abc' },
  'weekly-report': {
    name: 'Ada',
    lessonsCompleted: 4,
    minutesLearned: 96,
    reportUrl: 'https://lumora.app/report/2026-08-03',
    unsubscribeUrl: 'https://lumora.app/settings/notifications',
  },
}

const TEMPLATE_NAMES = Object.keys(EMAIL_TEMPLATES) as TemplateName[]

function installEnv(): void {
  resetEnvForTesting()
  Object.assign(process.env, {
    NODE_ENV: 'test',
    API_PORT: '3001',
    WEB_URL: 'http://localhost:5173',
    API_URL: 'http://localhost:3001',
    DATABASE_URL: 'postgresql://user:pw@host:6543/postgres',
    DIRECT_URL: 'postgresql://user:pw@host:5432/postgres',
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    SUPABASE_JWT_SECRET: 'a-test-jwt-secret-value-long-enough',
    OPENROUTER_API_KEY: 'openrouter-key',
    REDIS_URL: 'rediss://default:pw@host:6379',
    RESEND_API_KEY: 'resend-key',
    EMAIL_FROM: 'noreply@lumora.app',
  })
  loadEnv()
}

describe('EmailService', () => {
  let service: EmailService

  beforeEach(() => {
    sent.length = 0
    sendResult = { error: null }
    sendThrows = undefined
    installEnv()
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
    service = new EmailService()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetEnvForTesting()
  })

  describe('every template', () => {
    it.each(TEMPLATE_NAMES)('%s renders to deliverable HTML', async (template) => {
      await service.sendTemplate(TO, template, VARIABLES[template])

      const email = sent[0]
      expect(email?.html).toContain('<html')
      expect(email?.html).toContain('Lumora')
      expect(email?.subject.length).toBeGreaterThan(0)
    })

    /* ⚠️ A message with no text part reads as spam to filters and is blank in a
       plain-text client — invisible until deliverability drops. */
    it.each(TEMPLATE_NAMES)('%s carries a non-empty text alternative', async (template) => {
      await service.sendTemplate(TO, template, VARIABLES[template])

      expect(sent[0]?.text.trim().length).toBeGreaterThan(0)
    })

    it.each(TEMPLATE_NAMES)('%s sends from the configured address', async (template) => {
      await service.sendTemplate(TO, template, VARIABLES[template])

      expect(sent[0]?.from).toBe('noreply@lumora.app')
    })

    it.each(TEMPLATE_NAMES)('%s rejects missing variables before sending', async (template) => {
      await expect(service.sendTemplate(TO, template, {})).rejects.toBeInstanceOf(ValidationError)
      expect(sent).toHaveLength(0)
    })
  })

  /**
   * ⚠️ The action link is the entire purpose of three of these four emails. If
   * it is absent, malformed, or relative, the email is delivered and useless —
   * and for a password reset that means a locked-out user with no other route.
   */
  describe('action links', () => {
    it.each([
      ['welcome', 'https://lumora.app/learn'],
      ['verify-email', 'https://lumora.app/verify?token=abc'],
      ['reset-password', 'https://lumora.app/reset?token=abc'],
    ] as const)('%s links to %s in both html and text', async (template, url) => {
      await service.sendTemplate(TO, template, VARIABLES[template])

      /* In the `href` specifically, not merely somewhere in the document — the
         fallback paragraph prints the same URL as text, so a `toContain` on the
         body alone would still pass with the button's link missing entirely. */
      expect(sent[0]?.html).toContain(`href="${url}"`)
      expect(sent[0]?.text).toContain(url)
    })

    it('rejects a relative url, which resolves against nothing in an inbox', async () => {
      await expect(
        service.sendTemplate(TO, 'reset-password', { resetUrl: '/reset?token=abc' }),
      ).rejects.toBeInstanceOf(ValidationError)
    })

    it('names the offending field so a failed job says which value was wrong', async () => {
      await expect(
        service.sendTemplate(TO, 'verify-email', { verifyUrl: 'not-a-url' }),
      ).rejects.toMatchObject({ fields: { verifyUrl: expect.any(String) } })
    })
  })

  describe('unsubscribe', () => {
    /* ⚠️ Marketing mail must offer an opt-out; transactional mail must not. A
       user who unsubscribes from password resets cannot recover an account. */
    it('appears in the weekly report', async () => {
      await service.sendTemplate(TO, 'weekly-report', VARIABLES['weekly-report'])

      expect(sent[0]?.html).toContain('settings/notifications')
      expect(sent[0]?.html.toLowerCase()).toContain('unsubscribe')
    })

    it.each(['welcome', 'verify-email', 'reset-password'] as const)(
      'is absent from %s, which a user cannot opt out of and keep a working account',
      async (template) => {
        await service.sendTemplate(TO, template, VARIABLES[template])

        expect(sent[0]?.html.toLowerCase()).not.toContain('unsubscribe')
      },
    )
  })

  describe('when Resend fails', () => {
    it('surfaces a rejected call as a 502', async () => {
      sendThrows = new Error('ETIMEDOUT')

      await expect(
        service.send({ to: TO, subject: 'x', html: '<p>x</p>', text: 'x' }),
      ).rejects.toBeInstanceOf(ExternalServiceError)
    })

    /* ⚠️ Resend reports failures in the body rather than by rejecting. Unchecked,
       every send "succeeds" and the queue drains while nothing is delivered. */
    it('treats an error in the response body as a failure, not a success', async () => {
      sendResult = { error: { name: 'validation_error', message: 'domain not verified' } }

      await expect(
        service.send({ to: TO, subject: 'x', html: '<p>x</p>', text: 'x' }),
      ).rejects.toBeInstanceOf(ExternalServiceError)
    })

    it('does not log the recipient, which is personal data', async () => {
      const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      sendThrows = new Error('ETIMEDOUT')

      await service
        .send({ to: TO, subject: 'Reset your Lumora password', html: '<p>x</p>', text: 'x' })
        .catch(() => undefined)

      expect(JSON.stringify(error.mock.calls)).not.toContain(TO)
    })

    it('does not leak the api key in the user-facing message', async () => {
      sendThrows = new Error('unauthorized: resend-key')

      await service
        .send({ to: TO, subject: 'x', html: '<p>x</p>', text: 'x' })
        .catch((caught: unknown) => {
          expect((caught as ExternalServiceError).userMessage).not.toContain('resend-key')
        })

      expect.hasAssertions()
    })
  })
})
