/**
 * The Redis port — planner.md Slice 3, Step 3.8 (`src/infra/redis/`).
 *
 * ⚠️ Deliberately much smaller than `ioredis`'s surface. Everything above this
 * line depends on *these* eight methods, not on a Redis client, which is what
 * lets a spec hand `CacheService` a `Map` and lets Step 3.9's rate limiter be
 * tested without a server. The alternative — injecting `Redis` itself — makes
 * every test either boot a container or stub a class with three hundred methods
 * and a dozen `set` overloads.
 *
 * ⚠️ Nothing here throws on a connection failure. That is the single most
 * important property of this file and the reason it exists at all: Redis holds
 * cache entries and rate-limit counters, and **neither is worth a 500**. An
 * implementation that is unreachable reports a miss, a no-op, or `false`, and
 * the caller carries on to the origin. See `CacheService.wrap` for what that
 * buys, and `RedisService` for how it is enforced.
 */

/** Nest injection token — an interface has no runtime value to inject by. */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT')

export interface RedisClient {
  /** The stored string, or `null` for a miss — *including* when Redis is down. */
  get(key: string): Promise<string | null>

  /**
   * Stores a value with a mandatory expiry.
   *
   * ⚠️ There is no overload without a TTL, on purpose. An entry with no expiry
   * lives until something evicts it, and the thing that evicts it is either an
   * `maxmemory` policy chosen by someone else or a human at 3am. Every cache
   * entry in this codebase has an answer to "when does this become wrong?".
   */
  set(key: string, value: string, ttlSeconds: number): Promise<void>

  /** Deletes keys, returning how many existed. Missing keys are not an error. */
  del(keys: readonly string[]): Promise<number>

  /**
   * Keys matching a glob, found with `SCAN`.
   *
   * ⚠️ Never `KEYS`. `KEYS` is O(n) over the entire keyspace and blocks the
   * single Redis thread while it runs — on a shared instance that is an outage
   * for every other tenant, and Upstash rate-limits or refuses it outright.
   */
  scan(pattern: string): Promise<string[]>

  /**
   * Increments a counter and returns the new value, setting the expiry on the
   * first increment only. The primitive Step 3.9's fixed windows are built from.
   *
   * Returns `null` when Redis is unreachable — a rate limiter cannot count, so
   * it must decide whether to fail open or closed with that fact in hand rather
   * than be handed a fabricated `1`.
   */
  increment(key: string, ttlSeconds: number): Promise<number | null>

  /** Seconds until `key` expires; `null` if it is gone or has no expiry. */
  ttl(key: string): Promise<number | null>

  /** Round-trips a `PING`. `false` means unreachable — used by `/health/ready`. */
  ping(): Promise<boolean>
}
