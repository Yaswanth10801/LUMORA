/**
 * Error envelope tests — planner.md Slice 3, Steps 3.2, 3.5, 3.6 and 3.7.
 *
 * ⚠️ The `UNAUTHENTICATED` case is the reason this file was written during Step
 * 3.5 rather than 3.2. `packages/sdk/src/client.ts` refreshes an expired session
 * and retries exactly once, and only when it reads `error.code === 'UNAUTHENTICATED'`
 * — verbatim, from this body. A code derived from the status phrase says
 * `UNAUTHORIZED`, the refresh never fires, and every signed-in user is thrown
 * back to the sign-in page an hour after signing in. Nothing else in the system
 * notices; the failure is a support ticket, not a stack trace.
 *
 * ⚠️ Step 3.7 generalised that fix into a rule, and several expectations in this
 * file changed with it: **every** code the filter emits is now a member of the
 * `ApiErrorCode` union. It used to emit `INTERNAL_SERVER_ERROR`, `UNAUTHORIZED`
 * and `HTTP_499`, none of which are in that union — while `client.ts` casts the
 * body straight into it and reads the code without validating. Those strings
 * reached the browser wearing a type they did not satisfy.
 */

import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  AppError,
  ExternalServiceError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from '../errors/app-error'
import { REQUEST_ID_HEADER } from '../middleware/request-id.middleware'

import { HttpExceptionFilter, apiCodeForStatus } from './http-exception.filter'

import type { ErrorReporter } from '../errors/error-reporter'
import type { ArgumentsHost } from '@nestjs/common'

const REQUEST_ID = 'req-abc-123'

interface Captured {
  status: number
  body: {
    error: {
      code: string
      message: string
      fields?: Record<string, string>
      details?: unknown
      requestId: string
    }
  }
  headers: Record<string, string>
}

function makeHost(requestId: string | null = REQUEST_ID): {
  host: ArgumentsHost
  captured: Captured
} {
  const captured = { status: 0, headers: {} } as Captured

  const response = {
    setHeader: (name: string, value: string) => {
      captured.headers[name] = value
    },
    status: (code: number) => {
      captured.status = code
      return response
    },
    json: (body: Captured['body']) => {
      captured.body = body
    },
  }

  const request = {
    method: 'GET',
    originalUrl: '/api/v1/auth/me',
    headers: requestId === null ? {} : { [REQUEST_ID_HEADER]: requestId },
  }

  return {
    captured,
    host: {
      switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    } as unknown as ArgumentsHost,
  }
}

function envelopeFor(exception: unknown, reporter?: ErrorReporter): Captured {
  const { host, captured } = makeHost()
  new HttpExceptionFilter(reporter).catch(exception, host)
  return captured
}

/* The filter logs every failure it formats, which is right in production and
   pure noise here — several of these tests throw on purpose. Captured rather
   than silenced, because some tests below are about what gets logged. */
const logged = { error: vi.fn(), warn: vi.fn() }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(Logger.prototype, 'error').mockImplementation(logged.error)
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(logged.warn)
})

describe('HttpExceptionFilter', () => {
  it('wraps a 4xx in the Part 4.2 envelope', () => {
    const { status, body, headers } = envelopeFor(new NotFoundException('No such deck.'))

    expect(status).toBe(HttpStatus.NOT_FOUND)
    expect(body).toEqual({
      error: { code: 'NOT_FOUND', message: 'No such deck.', requestId: REQUEST_ID },
    })
    expect(headers[REQUEST_ID_HEADER]).toBe(REQUEST_ID)
  })

  it('omits `details` entirely when the thrower supplied none', () => {
    expect(envelopeFor(new NotFoundException('Gone.')).body.error).not.toHaveProperty('details')
  })

  it('forwards `details` when the thrower supplied some', () => {
    const details = [{ path: ['timezone'], message: 'must be an IANA time zone name' }]

    expect(
      envelopeFor(new BadRequestException({ message: 'Invalid.', details })).body.error.details,
    ).toEqual(details)
  })

  describe('an AppError', () => {
    it('keeps the code it declared, rather than one derived from its status', () => {
      const { status, body } = envelopeFor(new AppError('CONFLICT', 409, 'Already taken.'))

      expect(status).toBe(HttpStatus.CONFLICT)
      expect(body.error).toEqual({
        code: 'CONFLICT',
        message: 'Already taken.',
        requestId: REQUEST_ID,
      })
    })

    it('publishes its user message verbatim for a 4xx', () => {
      expect(envelopeFor(new NotFoundError('roadmap')).body.error.message).toBe(
        "We couldn't find that roadmap.",
      )
    })

    it('forwards its details for a 4xx', () => {
      const error = new AppError('CONFLICT', 409, 'Already taken.', { existingId: 'deck-1' })

      expect(envelopeFor(error).body.error.details).toEqual({ existingId: 'deck-1' })
    })

    /* ⚠️ `ExternalServiceError` is the case worth keeping: it is the only 5xx in
       the hierarchy, it carries the vendor's own error in `details`, and its
       status is 502 rather than 500. An earlier version of this filter derived a
       5xx code from the status phrase, which for 502 produced `BAD_GATEWAY` — not
       a member of the union the browser switches on. */
    it('is stripped to a generic 5xx when its status is a server error', () => {
      const cause = new Error('invalid api key sk-abc123')
      const { status, body } = envelopeFor(new ExternalServiceError('OpenAI', cause))

      expect(status).toBe(HttpStatus.BAD_GATEWAY)
      expect(body.error).toEqual({
        code: 'SERVER_ERROR',
        message: 'Something went wrong on our side. Please try again.',
        requestId: REQUEST_ID,
      })
      expect(JSON.stringify(body)).not.toContain('sk-abc123')
      expect(JSON.stringify(body)).not.toContain('OpenAI')
    })
  })

  /**
   * ⚠️ `fields`, and only `fields`. `packages/sdk/src/client.ts` reads
   * `payload.error.fields` to populate `ApiError.fields`, which is what puts a
   * message under the right input — so a map published under any other key is
   * indistinguishable, from the browser, from no map at all. The failure is
   * silent on both sides: the request 400s correctly, the log looks right, and
   * the form simply never shows the user what to fix.
   */
  describe('the field map on a validation failure', () => {
    it('is published under `fields`, where the SDK reads it', () => {
      const { status, body } = envelopeFor(new ValidationError({ name: 'must be text' }))

      expect(status).toBe(HttpStatus.BAD_REQUEST)
      expect(body.error).toEqual({
        code: 'VALIDATION_FAILED',
        message: 'Some of the details you entered need fixing.',
        fields: { name: 'must be text' },
        requestId: REQUEST_ID,
      })
    })

    it('is absent when the thrower supplied none', () => {
      expect(envelopeFor(new NotFoundException('Gone.')).body.error).not.toHaveProperty('fields')
    })

    /* An exception thrown by a layer we do not own is not a place where types
       are enforced — `getResponse()` returns `unknown`. A map whose values are
       not strings renders as `[object Object]` under the input, which is worse
       than nothing. */
    it.each([
      ['not an object', { fields: 'name is wrong' }],
      ['an array', { fields: ['name is wrong'] }],
      ['values that are not strings', { fields: { name: { message: 'wrong' } } }],
      ['empty', { fields: {} }],
    ])('is dropped when it is %s', (_case, payload) => {
      const exception = new BadRequestException({ message: 'Invalid.', ...payload })

      expect(envelopeFor(exception).body.error).not.toHaveProperty('fields')
    })

    /* ⚠️ A 5xx forwards nothing it was handed, for the same reason it forwards
       neither its message nor its code: whatever attached it was describing our
       internals to us, not to the caller. */
    it('is not forwarded from a 5xx', () => {
      const exception = new HttpException(
        { message: 'Pool exhausted.', fields: { host: 'db.internal:5432' } },
        HttpStatus.INTERNAL_SERVER_ERROR,
      )

      expect(envelopeFor(exception).body.error).not.toHaveProperty('fields')
      expect(JSON.stringify(envelopeFor(exception).body)).not.toContain('db.internal')
    })
  })

  describe('the code an exception is given', () => {
    it('is UNAUTHENTICATED for the error the guards throw', () => {
      const { status, body } = envelopeFor(new UnauthenticatedError())

      expect(status).toBe(HttpStatus.UNAUTHORIZED)
      expect(body.error.code).toBe('UNAUTHENTICATED')
      expect(body.error.message).toBe('Your session has expired. Please sign in again.')
    })

    /* ⚠️ Changed in Step 3.7, and the change is the point. This used to assert
       `UNAUTHORIZED` — the status phrase, and a code the SDK ignores — which is
       why `UnauthenticatedException` had to exist to override it. Now any 401
       from any layer, including Nest's own, gets the code that triggers the
       silent session refresh. The class of bug is gone rather than patched. */
    it("is UNAUTHENTICATED even for Nest's own 401", () => {
      expect(envelopeFor(new UnauthorizedException()).body.error.code).toBe('UNAUTHENTICATED')
    })

    /* ⚠️ Never a status phrase, and never `HTTP_499`. Anything the browser
       receives has to be a member of `ApiErrorCode`, and for a 4xx with no
       dedicated code the true statement is "something about the request needs
       fixing" — not "we broke". */
    it('collapses an unmapped 4xx onto VALIDATION_FAILED', () => {
      expect(envelopeFor(new HttpException('Closed.', 499)).body.error.code).toBe(
        'VALIDATION_FAILED',
      )
    })
  })

  describe('a 5xx', () => {
    it('replaces the message so nothing internal reaches the browser', () => {
      const { status, body } = envelopeFor(new Error('connect ECONNREFUSED 10.0.0.4:5432'))

      expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR)
      expect(body.error).toEqual({
        code: 'SERVER_ERROR',
        message: 'Something went wrong on our side. Please try again.',
        requestId: REQUEST_ID,
      })
      expect(JSON.stringify(body)).not.toContain('ECONNREFUSED')
    })

    /* ⚠️ A 5xx never names its own code, even when it carries one. The code is
       public; an internal one describes our internals. */
    it('ignores a code the exception tried to name for itself', () => {
      const exception = new AppError(
        'CONFLICT',
        HttpStatus.INTERNAL_SERVER_ERROR,
        'Timed out fetching a connection',
      )

      expect(envelopeFor(exception).body.error.code).toBe('SERVER_ERROR')
    })

    it('logs the stack rather than returning it', () => {
      const error = new Error('the database is on fire')
      const { body } = envelopeFor(error)

      expect(logged.error).toHaveBeenCalledWith(
        expect.stringContaining('500 SERVER_ERROR'),
        error.stack,
      )
      expect(JSON.stringify(body)).not.toContain('on fire')
    })

    it('still answers when something that is not an Error is thrown', () => {
      const { status, body } = envelopeFor('a bare string')

      expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR)
      expect(body.error.message).toBe('Something went wrong on our side. Please try again.')
    })
  })

  describe('reporting to the error reporter', () => {
    it('reports a 5xx, with the request id the response carries', () => {
      const reporter = { report: vi.fn() }
      const error = new Error('the database is on fire')

      envelopeFor(error, reporter)

      expect(reporter.report).toHaveBeenCalledWith(error, {
        requestId: REQUEST_ID,
        method: 'GET',
        url: 'GET /api/v1/auth/me',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'SERVER_ERROR',
      })
    })

    /* ⚠️ A 4xx is the caller being told they got something wrong. Reporting it
       would fill the tracker with other people's typos and bury the 5xx that
       matter — the signal this seam exists to carry. */
    it('does not report a 4xx', () => {
      const reporter = { report: vi.fn() }

      envelopeFor(new NotFoundError('roadmap'), reporter)

      expect(reporter.report).not.toHaveBeenCalled()
    })

    it('reports the original exception, not the sanitised envelope', () => {
      const reporter = { report: vi.fn() }
      const cause = new Error('invalid api key sk-abc123')
      const error = new ExternalServiceError('OpenAI', cause)

      envelopeFor(error, reporter)

      expect(reporter.report).toHaveBeenCalledWith(error, expect.anything())
    })

    /* ⚠️ The filter is the handler of last resort. An exception raised in here
       escapes to Express's default handler, which answers with an HTML error
       page — so a reporting outage would break the API contract for every 5xx at
       once. The report is optional; the response is not. */
    it('still returns the envelope when the reporter throws', () => {
      const reporter = {
        report: () => {
          throw new Error('sentry is down')
        },
      }

      const { status, body } = envelopeFor(new Error('the database is on fire'), reporter)

      expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR)
      expect(body.error.code).toBe('SERVER_ERROR')
      expect(logged.error).toHaveBeenCalledWith(
        expect.stringContaining('error reporter failed'),
        expect.stringContaining('sentry is down'),
      )
    })

    it('formats a 5xx normally when no reporter was given', () => {
      expect(envelopeFor(new Error('boom')).body.error.code).toBe('SERVER_ERROR')
    })
  })

  /* `requestId` middleware runs before everything, so this should be impossible
     — but the filter also catches failures from layers that ran before it, and a
     crash inside the error handler is the worst place to have one. */
  it('says `unknown` rather than failing when no request id was attached', () => {
    const { host, captured } = makeHost(null)

    new HttpExceptionFilter().catch(new NotFoundException('Gone.'), host)

    expect(captured.body.error.requestId).toBe('unknown')
  })
})

/**
 * ⚠️ Every value this returns must be a member of `ApiErrorCode`, and it mirrors
 * `codeForStatus()` in `packages/sdk/src/error.ts` — the fallback the browser uses
 * when a response has no readable envelope. The two disagreeing would mean the
 * same 404 is `NOT_FOUND` when the body parses and something else when it does not.
 */
describe('apiCodeForStatus', () => {
  it.each([
    [HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED'],
    [HttpStatus.FORBIDDEN, 'FORBIDDEN'],
    [HttpStatus.NOT_FOUND, 'NOT_FOUND'],
    [HttpStatus.REQUEST_TIMEOUT, 'TIMEOUT'],
    [HttpStatus.CONFLICT, 'CONFLICT'],
    [HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED'],
  ])('%d → %s', (status, code) => {
    expect(apiCodeForStatus(status)).toBe(code)
  })

  it.each([
    [HttpStatus.BAD_REQUEST],
    [HttpStatus.PAYLOAD_TOO_LARGE],
    [HttpStatus.UNSUPPORTED_MEDIA_TYPE],
    [HttpStatus.UNPROCESSABLE_ENTITY],
    [499],
  ])('%d → VALIDATION_FAILED, because the fault is in the request', (status) => {
    expect(apiCodeForStatus(status)).toBe('VALIDATION_FAILED')
  })

  it.each([
    [HttpStatus.INTERNAL_SERVER_ERROR],
    [HttpStatus.BAD_GATEWAY],
    [HttpStatus.SERVICE_UNAVAILABLE],
    [HttpStatus.GATEWAY_TIMEOUT],
  ])('%d → SERVER_ERROR, never the status phrase', (status) => {
    expect(apiCodeForStatus(status)).toBe('SERVER_ERROR')
  })
})
