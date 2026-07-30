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
    /** Field-level validation problems, keyed by field name. */
    fields?: Record<string, string>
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
  | 'TIMEOUT'
  | 'NETWORK'
  | 'SERVER_ERROR'

export function isApiFailure<T>(response: ApiResponse<T>): response is ApiFailure {
  return 'error' in response
}
