/**
 * The API envelope. Every endpoint returns exactly one of these two shapes,
 * never a bare value and never a stack trace (`AI_FOLLOWER.md` §8).
 */

/** A successful response. `meta` carries pagination when the route paginates. */
export interface ApiSuccess<T> {
  data: T
  meta?: ApiMeta
}

export interface ApiMeta {
  page?: number
  pageSize?: number
  total?: number
}

/** A failed response. `message` is safe to show a user verbatim. */
export interface ApiFailure {
  error: {
    code: ApiErrorCode
    message: string
    /**
     * Field-level validation problems, keyed by field name.
     *
     * ⚠️ The name of this key is load-bearing on both sides. `packages/sdk`
     * reads `error.fields` and nothing else to populate `ApiError.fields`, which
     * is what puts a message under the right input; the API's exception filter
     * writes it under this name only for `VALIDATION_FAILED`. A field map that
     * ships under any other key is not a smaller bug — it is the same bug as no
     * field map at all, except that it looks like it works.
     */
    fields?: Record<string, string>
    /** Anything else the failure carries. Not read by the form layer. */
    details?: unknown
    /** Echoes the `x-request-id` header, so a user can quote it in a report. */
    requestId?: string
  }
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

/**
 * Stable error codes. The browser switches on these; it never parses messages.
 */
export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  /**
   * The caller's AI allowance for the period is spent.
   *
   * ⚠️ Deliberately not `RATE_LIMITED`, even though both are 429s. A rate limit
   * clears in seconds and the remedy is to retry; an exhausted allowance clears
   * when the period resets and the remedy is to upgrade or wait. Behind one code
   * the browser could only tell them apart by parsing the message, which is what
   * this union exists to stop.
   */
  | 'AI_BUDGET_EXCEEDED'
  | 'AI_UNAVAILABLE'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'SERVER_ERROR'

export function isApiFailure<T>(response: ApiResponse<T>): response is ApiFailure {
  return 'error' in response
}
