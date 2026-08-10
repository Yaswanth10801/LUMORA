import type { ApiErrorCode } from '@lumora/types'

/**
 * The only error type the SDK throws. Callers switch on `code`, and can show
 * `message` to a user verbatim — the API never puts internals in it.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number
  readonly fields?: Record<string, string>

  constructor(
    code: ApiErrorCode,
    message: string,
    status: number,
    fields?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    if (fields !== undefined) this.fields = fields
  }

  /** True when retrying the same request could plausibly succeed. */
  get isRetryable(): boolean {
    return this.code === 'NETWORK' || this.code === 'TIMEOUT' || this.status >= 500
  }
}

/**
 * Maps an HTTP status to a code, for responses that are not a valid envelope.
 *
 * ⚠️ A 429 becomes `RATE_LIMITED` and never `AI_BUDGET_EXCEEDED`. Both are 429s,
 * and this function runs precisely when there is no body to tell them apart —
 * so it returns the one whose advice ("try again in a moment") is harmless if
 * wrong. Guessing the budget code would tell a user their allowance is gone on
 * the strength of a malformed response.
 */
export function codeForStatus(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHENTICATED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 422) return 'VALIDATION_FAILED'
  if (status === 429) return 'RATE_LIMITED'
  return 'SERVER_ERROR'
}

/** Plain-language fallbacks. Never surface a status code to a learner. */
const MESSAGES: Record<ApiErrorCode, string> = {
  UNAUTHENTICATED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: "You don't have access to this.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  VALIDATION_FAILED: 'Some of the details you entered need fixing.',
  CONFLICT: 'That change conflicts with something that already exists.',
  RATE_LIMITED: "You're going a little fast. Try again in a moment.",
  /* ⚠️ Says nothing about *when* the allowance returns. This is the fallback
     used when no response body arrived to carry the API's own message, and the
     reset cadence is the AI slice's to define — a fallback that guessed
     "next month" would be a promise made by the wrong layer. */
  AI_BUDGET_EXCEEDED: "You've used all of your AI allowance for this period.",
  AI_UNAVAILABLE: 'The tutor is briefly unavailable — try again in a moment.',
  TIMEOUT: 'That took too long to respond. Please try again.',
  NETWORK: "We couldn't reach Lumora. Check your connection and try again.",
  SERVER_ERROR: 'Something went wrong on our side. Please try again.',
}

export function messageForCode(code: ApiErrorCode): string {
  return MESSAGES[code]
}
