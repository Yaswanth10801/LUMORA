/**
 * The single exit for every failure — planner.md Slice 3, Step 3.2 item 5,
 * producing the Part 4.2 error envelope.
 *
 * ⚠️ Minimal by design. Step 3.7 adds the `AppError` hierarchy (so a domain
 * error can name its own code) and Sentry reporting for 5xx. The contract this
 * file already honours in full is the one that matters for security: the
 * response body is built from an allowlist, never from the exception, so a
 * database column name, file path, or stack trace cannot escape to the browser.
 */

import { STATUS_CODES } from 'node:http'

import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'

import { REQUEST_ID_HEADER, currentRequestId } from '../middleware/request-id.middleware'

import type { Request, Response } from 'express'

/** planner.md Part 4.2 — the shape every failing response takes. */
interface ErrorEnvelope {
  error: {
    code: string
    message: string
    details?: unknown
    requestId: string
  }
}

const GENERIC_SERVER_MESSAGE = 'Something went wrong on our side. Please try again.'

/* `getStatus()` returns a plain `number` and `HttpStatus` is an enum, so
   comparing them directly is a lint error. Widening once here keeps the enum as
   the source of the value instead of hard-coding 500 next to every comparison. */
const SERVER_ERROR_FLOOR: number = HttpStatus.INTERNAL_SERVER_ERROR

/* `STATUS_CODES[404]` is `'Not Found'`, which is exactly the code the planner's
   examples use once upper-snake-cased — so there is no hand-maintained map to
   drift out of step with the status codes it describes. */
function codeForStatus(status: number): string {
  const phrase = STATUS_CODES[status]
  return phrase === undefined
    ? `HTTP_${String(status)}`
    : phrase.toUpperCase().replace(/[^A-Z0-9]+/gu, '_')
}

/**
 * The status phrase, unless the thrower named a code itself.
 *
 * ⚠️ The override is not a convenience. Deriving codes from status phrases
 * happens to agree with the `ApiErrorCode` union in `packages/types` for 403,
 * 404, 409 and 429 — and disagrees for the one that matters most: 401 becomes
 * `UNAUTHORIZED`, while the SDK only refreshes an expired session when it reads
 * `UNAUTHENTICATED`. Rather than special-case that status here, an exception may
 * carry `{ code }` and be believed. `UnauthenticatedException` is the first user;
 * Step 3.7's `AppError` hierarchy makes it the normal path.
 */
function codeOf(exception: unknown, status: number): string {
  if (exception instanceof HttpException) {
    const body: unknown = exception.getResponse()
    if (typeof body === 'object' && body !== null && 'code' in body) {
      const { code } = body
      if (typeof code === 'string' && code !== '') return code
    }
  }

  return codeForStatus(status)
}

/** A `details` payload, but only when the thrower supplied one. */
function detailsOf(exception: HttpException): unknown {
  const body: unknown = exception.getResponse()
  if (typeof body !== 'object' || body === null) return undefined
  return 'details' in body ? body.details : undefined
}

function stackOf(exception: unknown): string {
  return exception instanceof Error ? (exception.stack ?? exception.message) : String(exception)
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception')

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp()
    const request = http.getRequest<Request>()
    const response = http.getResponse<Response>()

    const isHttp = exception instanceof HttpException
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR
    /* ⚠️ A 5xx never gets to name its own code, for the same reason it never
       gets to name its own message: the code is public and an internal one
       would describe our internals. */
    const code = status >= SERVER_ERROR_FLOOR ? codeForStatus(status) : codeOf(exception, status)
    const requestId = currentRequestId(request)

    /* A 4xx message was written by us for the caller. A 5xx message was written
       by whatever broke, so it is replaced rather than forwarded. */
    const message =
      isHttp && status < SERVER_ERROR_FLOOR ? exception.message : GENERIC_SERVER_MESSAGE
    const details = isHttp ? detailsOf(exception) : undefined

    const where = `${request.method} ${request.originalUrl}`
    if (status >= SERVER_ERROR_FLOOR) {
      this.logger.error(`${requestId} ${where} → ${String(status)} ${code}`, stackOf(exception))
    } else {
      this.logger.warn(`${requestId} ${where} → ${String(status)} ${code} — ${message}`)
    }

    const envelope: ErrorEnvelope = {
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
        requestId,
      },
    }

    response.setHeader(REQUEST_ID_HEADER, requestId)
    response.status(status).json(envelope)
  }
}
