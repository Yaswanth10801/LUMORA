/**
 * The typed cache — planner.md Slice 3, Step 3.8: "a typed `CacheService` with
 * `get/set/del/wrap(key, ttl, fn)`".
 *
 * ⚠️ The rule this whole file is built around: **a cache outage is not an
 * outage.** Every method here treats an unreachable or misbehaving Redis as a
 * miss and carries on. That is not defensive padding — it is the difference
 * between "the site got slower" and "the site went down" on the day Upstash has
 * an incident, and it is invisible in testing because Redis is up in testing.
 *
 * The corollary is that a cache can never hold the only copy of anything.
 * `wrap()` is the only sanctioned way to read one, because it takes the origin
 * as an argument and so cannot be used to build a read path that has no origin.
 */

import { Inject, Injectable, Logger } from '@nestjs/common'

import { REDIS_CLIENT, type RedisClient } from './redis.client'

/** Named windows, so a TTL at a call site reads as an intent rather than a number. */
export const CACHE_TTL = {
  /** Recomputed constantly anyway; this only absorbs bursts. */
  SECONDS_30: 30,
  MINUTE: 60,
  /** The default for "expensive, and slightly stale is fine". */
  MINUTES_5: 300,
  HOUR: 3_600,
  DAY: 86_400,
} as const

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name)

  /**
   * Origin calls currently in flight, keyed by cache key.
   *
   * ⚠️ This is the cache-stampede guard, and it matters most in exactly the
   * situation a cache is supposed to help with. When a hot key expires, every
   * concurrent request misses at once and every one of them calls the origin —
   * so the moment of highest load is the moment the cache stops absorbing it.
   * Callers that arrive while a fetch is running await *that* promise instead.
   *
   * Per-process, not distributed: four instances still make four origin calls,
   * not four hundred. A distributed lock would fix the remaining factor of four
   * at the cost of a lock to acquire, renew, and — the part that actually hurts
   * — release correctly when the holder dies mid-fetch.
   */
  private readonly inFlight = new Map<string, Promise<unknown>>()

  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClient) {}

  /**
   * The cached value, or `undefined` for a miss.
   *
   * ⚠️ `T` is asserted, not verified — the same trust `JSON.parse` always
   * requires. It holds because everything in this cache was put there by
   * `set()` in this codebase. It stops holding the moment something else writes
   * to the same Redis, which is why keys are namespaced per environment.
   */
  async get<T>(key: string): Promise<T | undefined> {
    const raw = await this.redis.get(key)
    if (raw === null) return undefined

    try {
      return JSON.parse(raw) as T
    } catch {
      /* A corrupt entry is a miss, not a 500. Whatever wrote it — a half-written
         value, an old serialisation format, another service sharing the keyspace
         — the caller's request is not the place to find out. Drop it so the next
         reader does not pay the same parse. */
      this.logger.warn(`Discarding unparseable cache entry at ${key}`)
      await this.del(key)
      return undefined
    }
  }

  /**
   * Stores a value under a mandatory TTL.
   *
   * ⚠️ `undefined` is not storable and is silently skipped. `JSON.stringify`
   * turns it into the literal `undefined`, which is not JSON — so it would be
   * written happily and then fail to parse on every read, producing a key that
   * is permanently a miss *and* permanently logged as corrupt.
   */
  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (value === undefined) return

    await this.redis.set(key, JSON.stringify(value), ttlSeconds)
  }

  /** Removes one or more keys. A key that was not there is not an error. */
  async del(...keys: readonly string[]): Promise<void> {
    if (keys.length === 0) return

    await this.redis.del(keys)
  }

  /**
   * Removes every key matching a glob — `user:42:*` after a profile change.
   *
   * ⚠️ Two round trips and no atomicity: keys created between the scan and the
   * delete survive. That is acceptable for invalidation, where the failure mode
   * is one stale entry for one TTL, and it is the reason this is separate from
   * `del()` rather than an overload of it. Do not build anything on top of it
   * that requires the pattern to be empty afterwards.
   */
  async delMatching(pattern: string): Promise<number> {
    const keys = await this.redis.scan(pattern)
    if (keys.length === 0) return 0

    return this.redis.del(keys)
  }

  /**
   * Read-through: the cached value, or `origin()`'s result cached for `ttlSeconds`.
   *
   * ⚠️ `origin` runs when the cache misses **and** whenever Redis is unreachable
   * or unparseable. It is therefore not a "sometimes" path — it is the correct
   * path, and the cache is the optimisation. A caller that would break if
   * `origin` ran twice is a caller that should not be using this method.
   *
   * ⚠️ A throwing `origin` is not cached, and the in-flight entry is cleared, so
   * the next caller retries. Caching failures would turn one blip into `ttl`
   * seconds of guaranteed failure for everyone.
   */
  async wrap<T>(key: string, ttlSeconds: number, origin: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key)
    if (cached !== undefined) return cached

    const pending = this.inFlight.get(key)
    if (pending !== undefined) return pending as Promise<T>

    const fetch = origin()
      .then(async (value) => {
        await this.set(key, value, ttlSeconds)
        return value
      })
      .finally(() => {
        this.inFlight.delete(key)
      })

    this.inFlight.set(key, fetch)
    return fetch
  }
}
