/**
 * What these tests hold in place is mostly *pairings* — a class, the status it
 * carries, and the code the browser switches on. Those three drifting apart is
 * the failure this whole file hierarchy exists to prevent, and it is invisible:
 * the response still has the right shape and the log still looks right.
 */

import { describe, expect, it } from 'vitest'

import {
  AiBudgetExceededError,
  AppError,
  ConflictError,
  ExternalServiceError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthenticatedError,
  ValidationError,
} from './app-error'

describe('AppError', () => {
  it('exposes the four fields the filter reads', () => {
    const error = new AppError('CONFLICT', 409, 'Already taken.', { field: 'email' })

    expect(error.code).toBe('CONFLICT')
    expect(error.httpStatus).toBe(409)
    expect(error.userMessage).toBe('Already taken.')
    expect(error.details).toEqual({ field: 'email' })
  })

  it("uses the user message as the Error's own message", () => {
    expect(new AppError('NOT_FOUND', 404, 'Nothing here.').message).toBe('Nothing here.')
  })

  it('leaves details undefined when none was given', () => {
    expect(new AppError('NOT_FOUND', 404, 'Nothing here.').details).toBeUndefined()
  })

  it('is a real Error, so a stack survives to the log', () => {
    const error = new AppError('SERVER_ERROR', 500, 'Broken.')

    expect(error).toBeInstanceOf(Error)
    expect(error.stack).toBeTypeOf('string')
  })

  /* ⚠️ `Error` sets `name` from its own prototype, so without the `new.target`
     line in the constructor every subclass logs as a bare "Error" — in the
     server log and in whatever the reporter forwards to. */
  it('reports the subclass name, not "Error"', () => {
    expect(new NotFoundError('roadmap').name).toBe('NotFoundError')
    expect(new AppError('SERVER_ERROR', 500, 'Broken.').name).toBe('AppError')
  })
})

describe('the subclass code and status pairings', () => {
  it.each([
    ['UnauthenticatedError', new UnauthenticatedError(), 'UNAUTHENTICATED', 401],
    ['ForbiddenError', new ForbiddenError(), 'FORBIDDEN', 403],
    ['NotFoundError', new NotFoundError('roadmap'), 'NOT_FOUND', 404],
    ['ValidationError', new ValidationError({ name: 'required' }), 'VALIDATION_FAILED', 400],
    ['ConflictError', new ConflictError(), 'CONFLICT', 409],
    ['RateLimitError', new RateLimitError(), 'RATE_LIMITED', 429],
    ['AiBudgetExceededError', new AiBudgetExceededError(), 'AI_BUDGET_EXCEEDED', 429],
    ['ExternalServiceError', new ExternalServiceError('OpenAI'), 'SERVER_ERROR', 502],
  ])('%s → %s %d', (_name, error, code, status) => {
    expect(error).toBeInstanceOf(AppError)
    expect(error.code).toBe(code)
    expect(error.httpStatus).toBe(status)
  })

  /* ⚠️ The pairing most likely to be "simplified" by a later reader, because the
     two classes look redundant at a glance: same status, similar names. They are
     not redundant. One means "retry shortly", the other means "your allowance is
     gone until the period resets", and only the code carries the difference. */
  it('separates a rate limit from an exhausted AI budget, despite both being 429s', () => {
    const rateLimit = new RateLimitError()
    const budget = new AiBudgetExceededError()

    expect(budget.httpStatus).toBe(rateLimit.httpStatus)
    expect(budget.code).not.toBe(rateLimit.code)
  })
})

describe('UnauthenticatedError', () => {
  /* ⚠️ No constructor argument for the reason, and that is the design. Four
     different rejection reasons share one message so that a caller without a
     session cannot use the response to learn whether an account exists. */
  it('says the same thing regardless of why the session failed', () => {
    expect(new UnauthenticatedError().userMessage).toBe(
      'Your session has expired. Please sign in again.',
    )
  })

  /* ⚠️ Takes no `details`, and that is load-bearing rather than an omission. The
     filter forwards `details` to the caller on any 4xx, so a rejection reason
     attached here would travel to whoever is probing — undoing the single shared
     message above. The reason belongs in the log, which the guard writes. */
  it('has no way to attach a reason that could reach the caller', () => {
    expect(new UnauthenticatedError().details).toBeUndefined()
    expect(UnauthenticatedError.length).toBe(0)
  })
})

describe('NotFoundError', () => {
  it('names the kind of thing that was missing', () => {
    expect(new NotFoundError('roadmap').userMessage).toBe("We couldn't find that roadmap.")
  })
})

describe('ValidationError', () => {
  it('carries the field map as a typed field, not a hand-built response body', () => {
    const error = new ValidationError({ name: 'must be text', 'settings.theme': 'must be light' })

    expect(error.fields).toEqual({ name: 'must be text', 'settings.theme': 'must be light' })
  })

  /* Byte-identical to `MESSAGES.VALIDATION_FAILED` in `packages/sdk/src/error.ts`
     — the string a user sees when no response arrives to carry this one. */
  it('defaults to the summary the SDK falls back to', () => {
    expect(new ValidationError({}).userMessage).toBe('Some of the details you entered need fixing.')
  })

  it('accepts an overriding summary', () => {
    expect(new ValidationError({ name: 'required' }, 'Check the form.').userMessage).toBe(
      'Check the form.',
    )
  })
})

describe('ExternalServiceError', () => {
  it('puts the vendor and the cause in details, for the log', () => {
    const cause = new Error('invalid api key')

    expect(new ExternalServiceError('OpenAI', cause).details).toEqual({
      service: 'OpenAI',
      cause,
    })
  })

  /* ⚠️ This is a 5xx, so the filter replaces the message before it ships — but
     the vendor's own error text must not be in the message even so. Relying on
     the filter alone would mean one refactor away from leaking it. */
  it('never puts the underlying error text in the user message', () => {
    const error = new ExternalServiceError('OpenAI', new Error('invalid api key sk-abc123'))

    expect(error.userMessage).toBe('The OpenAI service is unavailable.')
    expect(error.userMessage).not.toContain('sk-abc123')
  })
})
