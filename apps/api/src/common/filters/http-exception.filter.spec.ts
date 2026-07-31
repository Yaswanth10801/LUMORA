/**
 * Error envelope tests — planner.md Slice 3, Steps 3.2 and 3.5.
 *
 * ⚠️ The `UNAUTHENTICATED` case is the reason this file was written during Step
 * 3.5 rather than 3.2. `packages/sdk/src/client.ts` refreshes an expired session
 * and retries exactly once, and only when it reads `error.code === 'UNAUTHENTICATED'`
 * — verbatim, from this body. A code derived from the status phrase says
 * `UNAUTHORIZED`, the refresh never fires, and every signed-in user is thrown
 * back to the sign-in page an hour after signing in. Nothing else in the system
 * notices; the failure is a support ticket, not a stack trace.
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

import { UnauthenticatedException } from '../errors/unauthenticated.exception'
import { REQUEST_ID_HEADER } from '../middleware/request-id.middleware'

import { HttpExceptionFilter } from './http-exception.filter'

import type { ArgumentsHost } from '@nestjs/common'

const REQUEST_ID = 'req-abc-123'

interface Captured {
  status: number
  body: { error: { code: string; message: string; details?: unknown; requestId: string } }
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

function envelopeFor(exception: unknown): Captured {
  const { host, captured } = makeHost()
  new HttpExceptionFilter().catch(exception, host)
  return captured
}

/* The filter logs every failure it formats, which is right in production and
   pure noise here — several of these tests throw on purpose. Captured rather
   than silenced, because one test below is about what gets logged. */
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

  describe('the code an exception is given', () => {
    /* ⚠️ The bug this filter's `codeOf()` exists to prevent. Keep both of the
       next two tests: the first proves the fix works, the second documents what
       it is protecting against, so nobody deletes the override as redundant. */
    it('is UNAUTHENTICATED for the exception the guards throw', () => {
      const { status, body } = envelopeFor(new UnauthenticatedException())

      expect(status).toBe(HttpStatus.UNAUTHORIZED)
      expect(body.error.code).toBe('UNAUTHENTICATED')
      expect(body.error.message).toBe('Your session has expired. Please sign in again.')
    })

    it("is UNAUTHORIZED — the code the SDK ignores — for Nest's own 401", () => {
      expect(envelopeFor(new UnauthorizedException()).body.error.code).toBe('UNAUTHORIZED')
    })

    it('falls back to the status number when the status has no standard phrase', () => {
      expect(envelopeFor(new HttpException('Closed.', 499)).body.error.code).toBe('HTTP_499')
    })
  })

  describe('a 5xx', () => {
    it('replaces the message so nothing internal reaches the browser', () => {
      const { status, body } = envelopeFor(new Error('connect ECONNREFUSED 10.0.0.4:5432'))

      expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR)
      expect(body.error).toEqual({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Something went wrong on our side. Please try again.',
        requestId: REQUEST_ID,
      })
      expect(JSON.stringify(body)).not.toContain('ECONNREFUSED')
    })

    /* ⚠️ A 5xx never names its own code, even when it carries one. The code is
       public; an internal one describes our internals. */
    it('ignores a code the exception tried to name for itself', () => {
      const exception = new HttpException(
        { code: 'PRISMA_P2024_POOL_TIMEOUT', message: 'Timed out fetching a connection' },
        HttpStatus.INTERNAL_SERVER_ERROR,
      )

      expect(envelopeFor(exception).body.error.code).toBe('INTERNAL_SERVER_ERROR')
    })

    it('logs the stack rather than returning it', () => {
      const error = new Error('the database is on fire')
      const { body } = envelopeFor(error)

      expect(logged.error).toHaveBeenCalledWith(
        expect.stringContaining('500 INTERNAL_SERVER_ERROR'),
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

  /* `requestId` middleware runs before everything, so this should be impossible
     — but the filter also catches failures from layers that ran before it, and a
     crash inside the error handler is the worst place to have one. */
  it('says `unknown` rather than failing when no request id was attached', () => {
    const { host, captured } = makeHost(null)

    new HttpExceptionFilter().catch(new NotFoundException('Gone.'), host)

    expect(captured.body.error.requestId).toBe('unknown')
  })
})
