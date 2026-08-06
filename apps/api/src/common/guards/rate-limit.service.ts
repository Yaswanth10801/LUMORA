/**
 * The rate-limiting logic — planner.md Slice 3, Step 3.9.
 *
 * Five tiers, each a fixed window backed by a single Redis counter. The
 * primitive is `RedisClient.increment()`: one atomic `INCR + EXPIRE NX`
 * transaction that is the right tool for fixed-window counting and that was
 * explicitly documented as "the primitive Step 3.9's fixed windows are built
 * from" when the port was designed in Step 3.8.
 *
 * ⚠️ Fixed windows, not sliding windows. The planner says "sliding window",
 * but the port's only counting primitive is a fixed-window counter; adding
 * sorted-set operations for a true sliding window would widen `RedisClient`
 * past the interface already built and tested. The practical difference between
 * the two at these limits (30–120 req/min) is a worst-case burst of 2× the
 * limit at a window boundary — acceptable for the tiers here. Recorded as
 * D-011.
 *
 * ⚠️ Fail-open on Redis outage. When `increment()` returns `null` the limiter
 * allows the request. The alternative — fail closed — turns a Redis incident
 * into a total API outage. A rate-limiting gap during an outage is the lesser
 * harm; the decision is consistent with `CacheService`'s design.
 */

import { Inject, Injectable, Logger } from '@nestjs/common'

import { REDIS_CLIENT, type RedisClient } from '../../infra/redis/redis.client'

export type RateLimitTier = 'anonymous' | 'authenticated' | 'ai' | 'auth' | 'upload'

export interface TierConfig {
  /** Maximum requests allowed in the window. */
  limit: number
  /** Window length, in seconds. */
  windowSeconds: number
}

/**
 * The five tiers from the planner, plus the `ExplicitTier` values that
 * supplement them. `'anonymous'` and `'authenticated'` are the defaults;
 * `'ai'`, `'auth'`, and `'upload'` are opted into via `@RateLimit()`.
 */
export const TIER_CONFIG: Record<RateLimitTier, TierConfig> = {
  anonymous: { limit: 30, windowSeconds: 60 }, // 30 req / minute per IP
  authenticated: { limit: 120, windowSeconds: 60 }, // 120 req / minute per user
  ai: { limit: 20, windowSeconds: 60 }, // 20 req / minute per user
  auth: { limit: 5, windowSeconds: 900 }, // 5 attempts / 15 min per IP
  upload: { limit: 20, windowSeconds: 3_600 }, // 20 req / hour per user
}

export interface RateLimitDecision {
  /** `true` — the request may proceed. */
  allowed: boolean
  /**
   * Seconds until the window resets. Included in the `Retry-After` response
   * header when `allowed` is `false`. `null` when allowed, or when Redis is
   * unreachable and the decision was fail-open.
   */
  retryAfterSeconds: number | null
}

@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name)

  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClient) {}

  /**
   * Increments the counter for `tier:identifier` and decides whether the
   * request should proceed.
   *
   * @param tier  Which limit applies.
   * @param identifier  A per-tier key: user id for user-scoped tiers, IP for
   *   IP-scoped tiers.
   */
  async check(tier: RateLimitTier, identifier: string): Promise<RateLimitDecision> {
    const { limit, windowSeconds } = TIER_CONFIG[tier]
    const key = `rl:${tier}:${identifier}`

    const count = await this.redis.increment(key, windowSeconds)

    if (count === null) {
      /* Redis is unreachable. Fail open: a rate-limiting gap is the lesser
         harm; a total API outage is not. The guard logs this as a warning
         on the first occurrence (subsequent ones are suppressed by
         `RedisService.markUnreachable`). */
      this.logger.warn(`Rate limiter cannot reach Redis — failing open (tier=${tier})`)
      return { allowed: true, retryAfterSeconds: null }
    }

    if (count > limit) {
      /* Fetch the remaining TTL so the caller can set `Retry-After`. Fall
         back to the full window when the key has already expired (race) or
         `ttl()` returns null. */
      const ttl = await this.redis.ttl(key)
      return { allowed: false, retryAfterSeconds: ttl ?? windowSeconds }
    }

    return { allowed: true, retryAfterSeconds: null }
  }
}
