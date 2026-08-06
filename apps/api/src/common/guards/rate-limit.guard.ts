/**
 * Rate-limiting guard — planner.md Slice 3, Step 3.9.
 *
 * Registered globally via `APP_GUARD` in `RateLimitModule`. Runs after
 * `SupabaseAuthGuard` (which populates `request.user`) so the tier selection
 * can distinguish authenticated from anonymous requests.
 *
 * Tier selection:
 *   1. `@RateLimit('none')` — skip entirely (health checks, public landing pages)
 *   2. `@RateLimit('ai')` — AI endpoints: per user (or IP if unauthenticated)
 *   3. `@RateLimit('auth')` — brute-force defence: per IP, regardless of auth state
 *   4. `@RateLimit('upload')` — upload endpoints: per user (or IP if unauthenticated)
 *   5. Default, authenticated — 120 req/min per user id
 *   6. Default, anonymous — 30 req/min per client IP
 *
 * ⚠️ Non-HTTP contexts (queue job processors) are never rate-limited: they run
 * as the system, not as a user, and limiting them by IP would limit the worker
 * process itself.
 */

import { Injectable, Logger } from '@nestjs/common'
import { Reflector } from '@nestjs/core'

import { RateLimitError } from '../errors/app-error'

import { RATE_LIMIT_KEY, type ExplicitTier } from './rate-limit.decorator'
import { RateLimitService, type RateLimitTier } from './rate-limit.service'

import type { AuthenticatedRequest } from '../authenticated-request'
import type { CanActivate, ExecutionContext } from '@nestjs/common'
import type { Response } from 'express'

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name)

  constructor(
    private readonly reflector: Reflector,
    private readonly rateLimiter: RateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    /* Queue jobs pass through guards and have no HTTP request to rate-limit.
       They run as the system, not as a user. */
    if (context.getType() !== 'http') return true

    /* Handler first, then controller — same convention as `SupabaseAuthGuard`
       and `@Public()`. A `@RateLimit('none')` controller can still have one
       AI-tier route; a `@RateLimit('ai')` handler on a public controller wins
       over the controller's own annotation. */
    const explicit = this.reflector.getAllAndOverride<ExplicitTier | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    if (explicit === 'none') return true

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const response = context.switchToHttp().getResponse<Response>()

    const { effectiveTier, identifier } = this.resolve(explicit, request)

    const decision = await this.rateLimiter.check(effectiveTier, identifier)

    if (!decision.allowed) {
      if (decision.retryAfterSeconds !== null) {
        /* The CORS config in `main.ts` exposes this header so the frontend
           can read it and surface a "try again in N seconds" toast. */
        response.setHeader('Retry-After', String(decision.retryAfterSeconds))
      }

      this.logger.warn(
        `Rate limit exceeded — tier=${effectiveTier} retry=${String(decision.retryAfterSeconds)}s`,
      )

      throw new RateLimitError()
    }

    return true
  }

  /**
   * Maps the request to an `(effectiveTier, identifier)` pair.
   *
   * ⚠️ The identifier for `anonymous` and `auth` tiers is the client IP, not
   * a user id: those tiers are brute-force and flood defences against callers
   * who may not have an account yet. `request.ip` is the value Express
   * produces after applying the `trust proxy` setting; behind a reverse proxy
   * that setting should be enabled so the real client IP comes from
   * `X-Forwarded-For` rather than the proxy's own address.
   *
   * ⚠️ If `request.ip` is undefined (unusual; only possible in tests that
   * build a minimal request object) the fallback key `'unknown'` means
   * multiple callers share one counter. That is intentionally conservative:
   * if we cannot identify the caller, we cannot grant them unlimited access.
   */
  private resolve(
    explicit: ExplicitTier | undefined,
    request: AuthenticatedRequest,
  ): { effectiveTier: RateLimitTier; identifier: string } {
    const ip = request.ip ?? 'unknown'
    const userId = request.user?.id

    if (explicit === 'auth') {
      return { effectiveTier: 'auth', identifier: ip }
    }

    if (explicit === 'ai') {
      /* An unauthenticated caller hitting an AI endpoint is rate-limited by IP.
         In practice AI endpoints require auth, but this keeps the guard safe
         if a route is ever misconfigured. */
      return { effectiveTier: 'ai', identifier: userId ?? ip }
    }

    if (explicit === 'upload') {
      return { effectiveTier: 'upload', identifier: userId ?? ip }
    }

    /* Default: authenticated → per user id; anonymous → per IP. */
    if (userId !== undefined) {
      return { effectiveTier: 'authenticated', identifier: userId }
    }
    return { effectiveTier: 'anonymous', identifier: ip }
  }
}
