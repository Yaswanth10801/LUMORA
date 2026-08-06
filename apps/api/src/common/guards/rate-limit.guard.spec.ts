/**
 * Rate-limit guard tests — planner.md Slice 3, Step 3.9.
 *
 * ⚠️ The `@RateLimit()` decorator tests use a real `Reflector` reading real
 * decorators on a real class, not a stubbed lookup. This is the same pattern as
 * `supabase-auth.guard.spec.ts` and tests that the metadata key actually matches
 * what the decorator writes — a renamed constant breaks both at once and gets
 * caught, rather than passing guard tests and failing in production.
 *
 * `RateLimitService` is a stub so each test states one thing about the guard.
 */

import { Logger } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RateLimitError } from '../errors/app-error'

import { RateLimit } from './rate-limit.decorator'
import { RateLimitGuard } from './rate-limit.guard'

import type { RateLimitDecision, RateLimitService } from './rate-limit.service'
import type { AuthenticatedRequest, AuthenticatedUser } from '../authenticated-request'
import type { ExecutionContext } from '@nestjs/common'
import type { Response } from 'express'

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const CLIENT_IP = '203.0.113.55'

const user = { id: USER_ID } as unknown as AuthenticatedUser

/** Controller with one explicitly-tiered route and one with no decoration. */
class TestController {
  @RateLimit('ai')
  aiRoute(): void {
    /* metadata only */
  }

  @RateLimit('auth')
  authRoute(): void {
    /* metadata only */
  }

  @RateLimit('upload')
  uploadRoute(): void {
    /* metadata only */
  }

  @RateLimit('none')
  noLimitRoute(): void {
    /* metadata only */
  }

  defaultRoute(): void {
    /* metadata only */
  }
}

/* eslint-disable @typescript-eslint/unbound-method */
const route = {
  ai: TestController.prototype.aiRoute,
  auth: TestController.prototype.authRoute,
  upload: TestController.prototype.uploadRoute,
  none: TestController.prototype.noLimitRoute,
  default: TestController.prototype.defaultRoute,
}
/* eslint-enable @typescript-eslint/unbound-method */

function makeResponse(): Response & { headers: Record<string, string> } {
  const headers: Record<string, string> = {}
  return {
    headers,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value
      return this
    },
  } as unknown as Response & { headers: Record<string, string> }
}

function makeRequest(opts: { user?: AuthenticatedUser; ip?: string } = {}): AuthenticatedRequest {
  return {
    method: 'GET',
    originalUrl: '/api/v1/test',
    ip: opts.ip ?? CLIENT_IP,
    user: opts.user,
  } as unknown as AuthenticatedRequest
}

function makeContext(
  handler: (...args: never[]) => unknown,
  request: AuthenticatedRequest,
  response = makeResponse(),
): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as unknown as ExecutionContext
}

function makeGuard(decision: RateLimitDecision = { allowed: true, retryAfterSeconds: null }): {
  guard: RateLimitGuard
  check: ReturnType<typeof vi.fn>
} {
  const check = vi.fn().mockResolvedValue(decision)
  const guard = new RateLimitGuard(new Reflector(), { check } as unknown as RateLimitService)
  return { guard, check }
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
})

describe('RateLimitGuard', () => {
  describe('non-HTTP contexts', () => {
    it('skips rate limiting for queue job contexts', async () => {
      const { guard, check } = makeGuard()
      const ctx = {
        getType: () => 'rmq',
        getHandler: () => route.default,
        getClass: () => TestController,
        switchToHttp: () => ({
          getRequest: () => makeRequest(),
          getResponse: () => makeResponse(),
        }),
      } as unknown as ExecutionContext

      await expect(guard.canActivate(ctx)).resolves.toBe(true)
      expect(check).not.toHaveBeenCalled()
    })
  })

  describe('@RateLimit("none")', () => {
    it('skips rate limiting entirely', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.none, makeRequest())

      await expect(guard.canActivate(ctx)).resolves.toBe(true)
      expect(check).not.toHaveBeenCalled()
    })
  })

  describe('tier selection', () => {
    it('uses anonymous tier + client IP when no user is attached', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.default, makeRequest({ ip: CLIENT_IP }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('anonymous', CLIENT_IP)
    })

    it('uses authenticated tier + user id when a user is present', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.default, makeRequest({ user }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('authenticated', USER_ID)
    })

    it('@RateLimit("ai") uses AI tier + user id', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.ai, makeRequest({ user }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('ai', USER_ID)
    })

    it('@RateLimit("ai") falls back to IP when no user is present', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.ai, makeRequest({ ip: CLIENT_IP }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('ai', CLIENT_IP)
    })

    it('@RateLimit("auth") always uses IP, even when authenticated', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.auth, makeRequest({ user, ip: CLIENT_IP }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('auth', CLIENT_IP)
    })

    it('@RateLimit("upload") uses upload tier + user id', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.upload, makeRequest({ user }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('upload', USER_ID)
    })

    it('@RateLimit("upload") falls back to IP when no user is present', async () => {
      const { guard, check } = makeGuard()
      const ctx = makeContext(route.upload, makeRequest({ ip: CLIENT_IP }))

      await guard.canActivate(ctx)

      expect(check).toHaveBeenCalledWith('upload', CLIENT_IP)
    })
  })

  describe('when the request is allowed', () => {
    it('returns true', async () => {
      const { guard } = makeGuard({ allowed: true, retryAfterSeconds: null })
      const ctx = makeContext(route.default, makeRequest({ user }))

      await expect(guard.canActivate(ctx)).resolves.toBe(true)
    })
  })

  describe('when the limit is exceeded', () => {
    it('throws RateLimitError', async () => {
      const { guard } = makeGuard({ allowed: false, retryAfterSeconds: 42 })
      const ctx = makeContext(route.default, makeRequest())

      await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(RateLimitError)
    })

    it('sets the Retry-After header before throwing', async () => {
      const response = makeResponse()
      const { guard } = makeGuard({ allowed: false, retryAfterSeconds: 37 })
      const ctx = makeContext(route.default, makeRequest(), response)

      await guard.canActivate(ctx).catch(() => undefined)

      expect(response.headers['retry-after']).toBe('37')
    })

    it('does not set Retry-After when retryAfterSeconds is null (fail-open path)', async () => {
      const response = makeResponse()
      const { guard } = makeGuard({ allowed: false, retryAfterSeconds: null })
      const ctx = makeContext(route.default, makeRequest(), response)

      await guard.canActivate(ctx).catch(() => undefined)

      expect(response.headers['retry-after']).toBeUndefined()
    })

    it('throws with the standard 429 code', async () => {
      const { guard } = makeGuard({ allowed: false, retryAfterSeconds: 5 })
      const ctx = makeContext(route.default, makeRequest())

      const error = await guard.canActivate(ctx).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(RateLimitError)
      if (error instanceof RateLimitError) {
        expect(error.httpStatus).toBe(429)
        expect(error.code).toBe('RATE_LIMITED')
      }
    })
  })
})
