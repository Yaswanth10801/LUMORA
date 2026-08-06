/**
 * Cache tests — planner.md Slice 3, Step 3.8.
 *
 * ⚠️ Most of these are about Redis being *absent or wrong*, not about it
 * working. Caching a value and reading it back is the path that gets exercised
 * by hand on the first day; "Upstash is down" is the path that gets exercised
 * for the first time in production, at the worst possible moment, on every
 * endpoint at once. The contract that matters is that it degrades to slow rather
 * than to broken.
 */

import { Logger } from '@nestjs/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CACHE_TTL, CacheService } from './cache.service'

import type { RedisClient } from './redis.client'

/**
 * A `RedisClient` backed by a `Map`, which can be told to behave like a server
 * that is down — reporting misses and dropping writes, exactly as `RedisService`
 * does when its connection fails.
 */
class FakeRedis implements RedisClient {
  readonly store = new Map<string, string>()
  down = false
  readonly writes: { key: string; ttl: number }[] = []

  get(key: string): Promise<string | null> {
    if (this.down) return Promise.resolve(null)
    return Promise.resolve(this.store.get(key) ?? null)
  }

  set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.down) return Promise.resolve()
    this.writes.push({ key, ttl: ttlSeconds })
    this.store.set(key, value)
    return Promise.resolve()
  }

  del(keys: readonly string[]): Promise<number> {
    if (this.down) return Promise.resolve(0)
    return Promise.resolve(keys.filter((key) => this.store.delete(key)).length)
  }

  scan(pattern: string): Promise<string[]> {
    if (this.down) return Promise.resolve([])
    const matcher = new RegExp(`^${pattern.split('*').map(escapeRegex).join('.*')}$`)
    return Promise.resolve([...this.store.keys()].filter((key) => matcher.test(key)))
  }

  increment(): Promise<number | null> {
    return Promise.resolve(null)
  }

  ttl(): Promise<number | null> {
    return Promise.resolve(null)
  }

  ping(): Promise<boolean> {
    return Promise.resolve(!this.down)
  }
}

function escapeRegex(part: string): string {
  return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

let redis: FakeRedis
let cache: CacheService

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
  redis = new FakeRedis()
  cache = new CacheService(redis)
})

describe('get and set', () => {
  it('round-trips a value through JSON', async () => {
    await cache.set('user:1', { name: 'Ada', tags: ['a'] }, CACHE_TTL.MINUTE)

    await expect(cache.get('user:1')).resolves.toEqual({ name: 'Ada', tags: ['a'] })
  })

  it('reports a miss as undefined rather than null', async () => {
    await expect(cache.get('nothing')).resolves.toBeUndefined()
  })

  it('passes the TTL through to the store', async () => {
    await cache.set('k', 1, CACHE_TTL.HOUR)

    expect(redis.writes).toEqual([{ key: 'k', ttl: 3_600 }])
  })

  /* ⚠️ `JSON.stringify(undefined)` is `undefined` — not a string, and not JSON.
     Writing it produces a key that fails to parse on every subsequent read: a
     permanent miss that also logs itself as corruption every time. */
  it('refuses to store undefined', async () => {
    await cache.set('k', undefined, CACHE_TTL.MINUTE)

    expect(redis.writes).toEqual([])
  })

  /* `null` is a real JSON value and a legitimate thing to cache — "we looked,
     and there is nothing" is worth remembering. It must not be confused with a
     miss, which is why `get` reports misses as `undefined`. */
  it('stores null, and reads it back as null rather than as a miss', async () => {
    await cache.set('k', null, CACHE_TTL.MINUTE)

    await expect(cache.get('k')).resolves.toBeNull()
  })

  describe('when the stored value is not parseable', () => {
    beforeEach(() => {
      redis.store.set('poisoned', '{ this is not json')
    })

    it('reports a miss instead of throwing', async () => {
      await expect(cache.get('poisoned')).resolves.toBeUndefined()
    })

    it('deletes the entry so the next reader does not pay for it again', async () => {
      await cache.get('poisoned')

      expect(redis.store.has('poisoned')).toBe(false)
    })
  })
})

describe('del', () => {
  it('removes a key', async () => {
    await cache.set('k', 1, CACHE_TTL.MINUTE)
    await cache.del('k')

    await expect(cache.get('k')).resolves.toBeUndefined()
  })

  it('does nothing, rather than deleting everything, when given no keys', async () => {
    await cache.set('k', 1, CACHE_TTL.MINUTE)
    await cache.del()

    await expect(cache.get('k')).resolves.toEqual(1)
  })

  it('removes every key matching a pattern', async () => {
    await cache.set('user:1:profile', 'a', CACHE_TTL.MINUTE)
    await cache.set('user:1:settings', 'b', CACHE_TTL.MINUTE)
    await cache.set('user:2:profile', 'c', CACHE_TTL.MINUTE)

    await expect(cache.delMatching('user:1:*')).resolves.toBe(2)
    await expect(cache.get('user:2:profile')).resolves.toBe('c')
  })
})

describe('wrap', () => {
  it('calls the origin on a miss and caches the result', async () => {
    const origin = vi.fn().mockResolvedValue({ id: 7 })

    await expect(cache.wrap('k', CACHE_TTL.MINUTE, origin)).resolves.toEqual({ id: 7 })
    await expect(cache.wrap('k', CACHE_TTL.MINUTE, origin)).resolves.toEqual({ id: 7 })
    expect(origin).toHaveBeenCalledTimes(1)
  })

  /* ⚠️ The stampede guard. When a hot key expires, every concurrent request
     misses at once — so without this, the moment of peak load is the moment the
     cache stops absorbing it and the database takes the full fan-out. */
  it('makes one origin call when several callers miss simultaneously', async () => {
    let release!: (value: string) => void
    const origin = vi.fn().mockReturnValue(
      new Promise<string>((resolve) => {
        release = resolve
      }),
    )

    const callers = [
      cache.wrap('hot', CACHE_TTL.MINUTE, origin),
      cache.wrap('hot', CACHE_TTL.MINUTE, origin),
      cache.wrap('hot', CACHE_TTL.MINUTE, origin),
    ]
    release('value')

    await expect(Promise.all(callers)).resolves.toEqual(['value', 'value', 'value'])
    expect(origin).toHaveBeenCalledTimes(1)
  })

  /* ⚠️ Caching a failure would turn one blip into a full TTL of guaranteed
     failure for every caller — the cache would be actively spreading the
     outage rather than absorbing it. */
  it('does not cache a failure, and lets the next caller retry', async () => {
    const origin = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValue('ok')

    await expect(cache.wrap('k', CACHE_TTL.MINUTE, origin)).rejects.toThrow('db down')
    await expect(cache.wrap('k', CACHE_TTL.MINUTE, origin)).resolves.toBe('ok')
    expect(origin).toHaveBeenCalledTimes(2)
  })

  it('propagates the origin failure rather than swallowing it', async () => {
    await expect(
      cache.wrap('k', CACHE_TTL.MINUTE, () => Promise.reject(new Error('boom'))),
    ).rejects.toThrow('boom')
  })
})

/**
 * ⚠️ The section that justifies the whole port. `RedisService` returns these
 * same values — `null`, `0`, `[]` — when its connection fails, so this is the
 * literal behaviour of a Redis outage, not an approximation of one.
 */
describe('when Redis is unreachable', () => {
  beforeEach(() => {
    redis.down = true
  })

  it('reports a miss instead of throwing', async () => {
    await expect(cache.get('k')).resolves.toBeUndefined()
  })

  it('drops a write instead of throwing', async () => {
    await expect(cache.set('k', 1, CACHE_TTL.MINUTE)).resolves.toBeUndefined()
  })

  it('still answers from the origin, so the endpoint gets slower rather than failing', async () => {
    const origin = vi.fn().mockResolvedValue('from the database')

    await expect(cache.wrap('k', CACHE_TTL.MINUTE, origin)).resolves.toBe('from the database')
  })

  /* Every call goes to the origin — the cache is doing nothing at all — but
     every call still returns the right answer. That is the trade this design
     makes, stated as a test so nobody "optimises" it into a hard dependency. */
  it('stops deduplicating, but never stops answering', async () => {
    const origin = vi.fn().mockResolvedValue('x')

    await cache.wrap('k', CACHE_TTL.MINUTE, origin)
    await cache.wrap('k', CACHE_TTL.MINUTE, origin)

    expect(origin).toHaveBeenCalledTimes(2)
  })
})
