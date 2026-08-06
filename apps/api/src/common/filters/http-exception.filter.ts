/**
 * The single exit for every failure — planner.md Slice 3, Steps 3.2 item 5, 3.6
 * and 3.7, producing the Part 4.2 error envelope.
 *
 * Two contracts, and the security one has held since Step 3.2: the response body
 * is built from an allowlist, never from the exception, so a database column
 * name, file path, or stack trace cannot escape to the browser.
 *
 * ⚠️ The second contract is new in Step 3.7 and it is a *type* contract the
 * compiler could not previously see. `code` is `ApiErrorCode` — the union
 * `packages/sdk` casts the response into and the browser switches on. The filter
 * used to derive codes from HTTP status phrases, which produced strings that are
 * not in that union at all: `INTERNAL_SERVER_ERROR` for a 500, `UNAUTHORIZED` for
 * a 401, `HTTP_499` for anything exotic. `packages/sdk/src/client.ts` reads
 * `payload.error.code` verbatim into `ApiError.code` without validating it, so
 * those strings arrived in the browser wearing a type they did not satisfy, and
 * an exhaustive switch on them silently matched nothing.
 *
 * Now every code comes from one of exactly two places, both union-typed:
 * `AppError.code`, or `apiCodeForStatus()`. There is no third path — in
 * particular an exception can no longer name its own code in its response body,
 * because that was a hand-typed string with no compiler checking it. Throw an
 * `AppError` instead.
 */

import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'

import { AppError, ValidationError } from '../errors/app-error'
import { REQUEST_ID_HEADER, currentRequestId } from '../middleware/request-id.middleware'

import type { ErrorReporter } from '../errors/error-reporter'
import type { ApiErrorCode } from '@lumora/types'
import type { Request, Response } from 'express'

/** planner.md Part 4.2 — the shape every failing response takes. */
interface ErrorEnvelope {
  error: {
    code: ApiErrorCode
    message: string
    /**
     * Field-level problems, keyed by field name — see `ApiFailure` in
     * `packages/types/src/api.ts`, which is the same shape from the other side.
     *
     * ⚠️ `fields`, not `details`, and the distinction is not cosmetic:
     * `packages/sdk/src/client.ts` reads `payload.error.fields` and nothing else
     * to populate `ApiError.fields`, which is what puts a message under the
     * right input. `ValidationError` is what supplies it.
     */
    fields?: Record<string, string>
    details?: unknown
    requestId: string
  }
}

const GENERIC_SERVER_MESSAGE = 'Something went wrong on our side. Please try again.'

/* `getStatus()` returns a plain `number` and `HttpStatus` is an enum, so
   comparing them directly is a lint error (`no-unsafe-enum-comparison`, and it
   is right — a `number` is not a member of the enum's domain). Widening once
   here keeps the enum as the source of each value instead of hard-coding 400 and
   500 next to every comparison. */
const CLIENT_ERROR_FLOOR: number = HttpStatus.BAD_REQUEST
const SERVER_ERROR_FLOOR: number = HttpStatus.INTERNAL_SERVER_ERROR

/**
 * ⚠️ A `Map` keyed by `number` rather than a `switch` on `HttpStatus`, for the
 * same reason as the two constants above: the input is an arbitrary number that
 * may not be an enum member at all — `499` is a real status Nest will happily
 * carry. `HttpStatus` stays as the source of every key, so the values are still
 * named rather than magic.
 */
const CODE_BY_STATUS = new Map<number, ApiErrorCode>([
  [HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED'],
  [HttpStatus.FORBIDDEN, 'FORBIDDEN'],
  [HttpStatus.NOT_FOUND, 'NOT_FOUND'],
  [HttpStatus.REQUEST_TIMEOUT, 'TIMEOUT'],
  [HttpStatus.CONFLICT, 'CONFLICT'],
  [HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED'],
])

/**
 * A status, mapped into the `ApiErrorCode` union — never outside it.
 *
 * ⚠️ Mirrors `codeForStatus()` in `packages/sdk/src/error.ts`, which the browser
 * falls back to when a response carries no readable envelope. The two agreeing
 * matters: otherwise the same 404 is `NOT_FOUND` when the body parses and
 * something else when it does not.
 *
 * The unmapped-4xx case is a judgement call. A 413, 415 or 422 has no dedicated
 * code, and `SERVER_ERROR` would tell the user we broke when in fact their
 * request was unacceptable — so they collapse onto `VALIDATION_FAILED`, which is
 * the true statement available: something about the request needs fixing.
 */
export function apiCodeForStatus(status: number): ApiErrorCode {
  if (status >= SERVER_ERROR_FLOOR) return 'SERVER_ERROR'

  const mapped = CODE_BY_STATUS.get(status)
  if (mapped !== undefined) return mapped

  return status >= CLIENT_ERROR_FLOOR ? 'VALIDATION_FAILED' : 'SERVER_ERROR'
}

/** The envelope's fields, before the 5xx gate decides what may actually ship. */
interface Raised {
  status: number
  code: ApiErrorCode
  message: string
  fields?: Record<string, string>
  details?: unknown
}

/** A `details` payload, but only when the thrower supplied one. */
function detailsOf(exception: HttpException): unknown {
  const body: unknown = exception.getResponse()
  if (typeof body !== 'object' || body === null) return undefined
  return 'details' in body ? body.details : undefined
}

/**
 * The field → message map off an `HttpException`, but only a well-formed one.
 *
 * ⚠️ `ValidationError` is the sanctioned way to produce a field map, and it is
 * typed, so this path exists for exceptions thrown by layers we do not own. The
 * shape is checked rather than trusted, because this map is the one part of the
 * envelope rendered next to a user's own input and `getResponse()` returns
 * `unknown` by design. Anything that is not `Record<string, string>` is dropped
 * entirely rather than half-forwarded: a form handed `{ name: { toString } }`
 * renders `[object Object]` under the field, which is worse than no message.
 */
function fieldsOf(exception: HttpException): Record<string, string> | undefined {
  const body: unknown = exception.getResponse()
  if (typeof body !== 'object' || body === null || !('fields' in body)) return undefined

  const { fields } = body
  if (typeof fields !== 'object' || fields === null || Array.isArray(fields)) return undefined

  const entries = Object.entries(fields)
  if (entries.length === 0) return undefined
  if (!entries.every(([, message]) => typeof message === 'string')) return undefined

  return Object.fromEntries(entries) as Record<string, string>
}

/**
 * Normalises anything thrown into the envelope's fields.
 *
 * ⚠️ `AppError` first. It is the only branch where the code was checked by the
 * compiler rather than derived, so a deliberate error keeps the code it declared.
 */
function raisedFrom(exception: unknown): Raised {
  if (exception instanceof AppError) {
    return {
      status: exception.httpStatus,
      code: exception.code,
      message: exception.userMessage,
      ...(exception instanceof ValidationError ? { fields: exception.fields } : {}),
      ...(exception.details === undefined ? {} : { details: exception.details }),
    }
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus()
    const fields = fieldsOf(exception)
    const details = detailsOf(exception)

    return {
      status,
      code: apiCodeForStatus(status),
      message: exception.message,
      ...(fields === undefined ? {} : { fields }),
      ...(details === undefined ? {} : { details }),
    }
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: 'SERVER_ERROR',
    message: GENERIC_SERVER_MESSAGE,
  }
}

function stackOf(exception: unknown): string {
  return exception instanceof Error ? (exception.stack ?? exception.message) : String(exception)
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception')

  /**
   * @param reporter Where 5xx go besides the log. Omitted means they go nowhere
   * besides the log — see `error-reporter.ts` for why there is no no-op object.
   */
  constructor(private readonly reporter?: ErrorReporter) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp()
    const request = http.getRequest<Request>()
    const response = http.getResponse<Response>()

    const raised = raisedFrom(exception)
    const requestId = currentRequestId(request)

    /* ⚠️ One gate, applied to all four of the caller-visible fields at once. A
       5xx names neither its own code nor its own message, and forwards neither
       `fields` nor `details`, for one reason: whatever attached them was
       describing our internals to us, not to the caller. */
    const isServerError = raised.status >= SERVER_ERROR_FLOOR
    const code = isServerError ? apiCodeForStatus(raised.status) : raised.code
    const message = isServerError ? GENERIC_SERVER_MESSAGE : raised.message
    const fields = isServerError ? undefined : raised.fields
    const details = isServerError ? undefined : raised.details

    const where = `${request.method} ${request.originalUrl}`
    if (isServerError) {
      this.logger.error(
        `${requestId} ${where} → ${String(raised.status)} ${code}`,
        stackOf(exception),
      )
      this.report(exception, {
        requestId,
        method: request.method,
        url: where,
        status: raised.status,
        code,
      })
    } else {
      this.logger.warn(`${requestId} ${where} → ${String(raised.status)} ${code} — ${message}`)
    }

    const envelope: ErrorEnvelope = {
      error: {
        code,
        message,
        ...(fields === undefined ? {} : { fields }),
        ...(details === undefined ? {} : { details }),
        requestId,
      },
    }

    response.setHeader(REQUEST_ID_HEADER, requestId)
    response.status(raised.status).json(envelope)
  }

  /**
   * ⚠️ Guarded, even though `ErrorReporter.report` is documented as never
   * throwing. This is the handler of last resort: an exception raised here would
   * escape into Express's default handler, which replaces our envelope with an
   * HTML error page — turning a reporting outage into a broken API contract for
   * every 5xx at once. The report is the optional part; the response is not.
   */
  private report(exception: unknown, context: Parameters<ErrorReporter['report']>[1]): void {
    if (this.reporter === undefined) return

    try {
      this.reporter.report(exception, context)
    } catch (failure) {
      this.logger.error(`${context.requestId} error reporter failed`, stackOf(failure))
    }
  }
}
