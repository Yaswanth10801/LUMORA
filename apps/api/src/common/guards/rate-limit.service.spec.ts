/**
 * Rate-limit service tests — planner.md Slice 3, Step 3.9.
 *
 * Tests use a `FakeRedisClient` that implements the full `RedisClient` port
 * with an in-memory counter map. This lets every test run without a server
 * while still exercising the actual counting logic, the fail-open path, and
 * the `Retry-After` seconds calculation.
 *
 * ⚠️ The most important tests are the outage tests at the bottom. "Redis is
 * down" is the path that gets exercised for the first time in production.
 */

import { Logger } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TIER_CONFIG, RateLimitService } from './rate-limit.service'

import type { RateLimitTier } from './rate-limit.service'
import type { RedisClient } from '../../infra/redis/redis.client'

/** An in-memory counter store that can be told to simulate an outage. */
class FakeRedisClient implements RedisClient {
  private readonly counters = new Map<string, { count: number; expiresAt: number }>()

  /** Set to `true` to simulate a Redis outage. */
  down = false

  get(key: string): Promise<string | null> {
    if (this.down) return Promise.resolve(null)
    const entry = this.counters.get(key)
    if (!entry || Date.now() > entry.expiresAt) return Promise.resolve(null)
    return Promise.resolve(String(entry.count))
  }

  set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.down) return Promise.resolve()
    this.counters.set(key, { count: Number(value), expiresAt: Date.now() + ttlSeconds * 1_000 })
    return Promise.resolve()
  }

  del(keys: readonly string[]): Promise<number> {
    if (this.down) return Promise.resolve(0)
    return Promise.resolve(keys.filter((key) => this.counters.delete(key)).length)
  }

  scan(): Promise<string[]> {
    return Promise.resolve([...this.counters.keys()])
  }

  increment(key: string, ttlSeconds: number): Promise<number | null> {
    if (this.down) return Promise.resolve(null)

    const existing = this.counters.get(key)
    if (!existing || Date.now() > existing.expiresAt) {
      this.counters.set(key, { count: 1, expiresAt: Date.now() + ttlSeconds * 1_000 })
      return Promise.resolve(1)
    }

    existing.count++
    return Promise.resolve(existing.count)
  }

  ttl(key: string): Promise<number | null> {
    if (this.down) return Promise.resolve(null)
    const entry = this.counters.get(key)
    if (!entry || Date.now() > entry.expiresAt) return Promise.resolve(null)
    return Promise.resolve(Math.ceil((entry.expiresAt - Date.now()) / 1_000))
  }

  ping(): Promise<boolean> {
    return Promise.resolve(!this.down)
  }
}

let redis: FakeRedisClient
let service: RateLimitService

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
  redis = new FakeRedisClient()
  service = new RateLimitService(redis)
})

describe('check() — within limit', () => {
  it.each<[RateLimitTier]>([['anonymous'], ['authenticated'], ['ai'], ['auth'], ['upload']])(
    'allows the first request on the %s tier',
    async (tier) => {
      const decision = await service.check(tier, 'id-1')
      expect(decision.allowed).toBe(true)
      expect(decision.retryAfterSeconds).toBeNull()
    },
  )

  it('allows requests up to exactly the limit', async () => {
    const { limit } = TIER_CONFIG.anonymous
    for (let i = 0; i < limit; i++) {
      const decision = await service.check('anonymous', '10.0.0.1')
      expect(decision.allowed).toBe(true)
    }
  })
})

describe('check() — at and over limit', () => {
  it('blocks the request that exceeds the limit', async () => {
    const { limit } = TIER_CONFIG.anonymous
    for (let i = 0; i < limit; i++) {
      await service.check('anonymous', '10.0.0.1')
    }

    const decision = await service.check('anonymous', '10.0.0.1')
    expect(decision.allowed).toBe(false)
  })

  it('returns a positive retryAfterSeconds when blocked', async () => {
    const { limit } = TIER_CONFIG.anonymous
    for (let i = 0; i <= limit; i++) {
      await service.check('anonymous', '10.0.0.1')
    }

    const decision = await service.check('anonymous', '10.0.0.1')
    expect(decision.allowed).toBe(false)
    expect(decision.retryAfterSeconds).toBeGreaterThan(0)
  })

  it('falls back to windowSeconds when ttl() returns null (race)', async () => {
    const { limit, windowSeconds } = TIER_CONFIG.auth
    for (let i = 0; i <= limit; i++) {
      await service.check('auth', '10.0.0.2')
    }

    // Simulate ttl miss after block
    vi.spyOn(redis, 'ttl').mockResolvedValue(null)
    const decision = await service.check('auth', '10.0.0.2')

    expect(decision.allowed).toBe(false)
    expect(decision.retryAfterSeconds).toBe(windowSeconds)
  })
})

describe('check() — counter isolation', () => {
  it('counts different identifiers independently', async () => {
    const { limit } = TIER_CONFIG.authenticated
    for (let i = 0; i < limit; i++) {
      await service.check('authenticated', 'user-a')
    }

    // user-b has their own counter, untouched
    const decision = await service.check('authenticated', 'user-b')
    expect(decision.allowed).toBe(true)
  })

  it('counts different tiers independently', async () => {
    const { limit } = TIER_CONFIG.ai
    for (let i = 0; i <= limit; i++) {
      await service.check('ai', 'user-x')
    }

    // same identifier, different tier — separate key
    const decision = await service.check('authenticated', 'user-x')
    expect(decision.allowed).toBe(true)
  })
})

describe('check() — Redis outage', () => {
  it('fails open when increment() returns null', async () => {
    redis.down = true

    const decision = await service.check('anonymous', '10.0.0.3')

    expect(decision.allowed).toBe(true)
    expect(decision.retryAfterSeconds).toBeNull()
  })

  it('logs a warning on the fail-open path', async () => {
    redis.down = true
    const warn = vi.spyOn(Logger.prototype, 'warn')

    await service.check('authenticated', 'user-1')

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('failing open'))
  })
})

describe('check() — tier configs are correct', () => {
  it.each<[RateLimitTier, number, number]>([
    ['anonymous', 30, 60],
    ['authenticated', 120, 60],
    ['ai', 20, 60],
    ['auth', 5, 900],
    ['upload', 20, 3_600],
  ])('%s: limit=%d window=%ds', (tier, limit, windowSeconds) => {
    expect(TIER_CONFIG[tier].limit).toBe(limit)
    expect(TIER_CONFIG[tier].windowSeconds).toBe(windowSeconds)
  })
})
