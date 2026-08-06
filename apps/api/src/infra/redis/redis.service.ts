/**
 * The Redis connection — planner.md Slice 3, Step 3.8 (`src/infra/redis/`).
 *
 * The only place in the codebase that knows `ioredis` exists. Everything else
 * depends on the `RedisClient` port next door, which is why `CacheService` and
 * Step 3.9's rate limiter can be tested without a server.
 *
 * ⚠️ Every method swallows connection failures and returns the "I don't know"
 * value — `null`, `0`, `false`. Read `redis.client.ts` for why: Redis holds
 * cache entries and rate-limit counters, and losing either is a degradation, not
 * an outage. A `CacheService.get` that threw would turn a Redis incident into a
 * 500 on every endpoint that caches anything, which is the opposite of what a
 * cache is for.
 *
 * ⚠️ This is *not* a licence to swallow errors elsewhere. It works here only
 * because every caller has a defined behaviour for "Redis said nothing", and
 * because the failure is still logged. A store whose absence changes an answer
 * must not be reached through this class.
 */

import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common'
import { Redis } from 'ioredis'

import { getEnv } from '../../config/env.config'

import type { RedisClient } from './redis.client'

/**
 * ⚠️ Applied by hand rather than through `ioredis`'s own `keyPrefix` option, and
 * the difference is a bug waiting to happen. `keyPrefix` rewrites the keys sent
 * to commands but **not** a `SCAN` `MATCH` pattern, while the keys `SCAN`
 * returns come back *with* the prefix — so scanning and then deleting through
 * the same client double-prefixes every key and silently deletes nothing.
 * Owning the namespace here keeps one rule instead of two.
 *
 * Per environment, because staging and production may share one Upstash
 * instance and a cache entry crossing between them is unattributable.
 */
function namespaceFor(nodeEnv: string): string {
  return `lumora:${nodeEnv}:`
}

/** Long enough to survive a blip, short enough not to hold a request open. */
const CONNECT_TIMEOUT_MS = 5_000

/** How long `SCAN` may spend per round trip. Not a limit on keys returned. */
const SCAN_BATCH = 500

@Injectable()
export class RedisService implements RedisClient, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name)
  private readonly client: Redis
  private readonly namespace: string

  /** Suppresses the log flood a sustained outage would otherwise produce. */
  private reachable = true

  constructor() {
    const env = getEnv()
    this.namespace = namespaceFor(env.NODE_ENV)

    this.client = new Redis(env.REDIS_URL, {
      /* Constructing this service must not open a socket. Nest instantiates
         providers eagerly, including in a test that never touches Redis. */
      lazyConnect: true,
      connectTimeout: CONNECT_TIMEOUT_MS,

      /* ⚠️ The two options that make "fail fast" true rather than aspirational.
         By default `ioredis` queues commands while disconnected and retries each
         one 20 times — so a `cache.get` during an outage does not miss, it hangs
         for the better part of a minute and then rejects, holding a request open
         the whole time. One retry, no offline queue: the command fails in
         milliseconds, `CacheService` reports a miss, and the request goes to the
         origin. That is exactly the degradation we want. */
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,

      /* Reconnection is separate from command retries and stays generous: the
         connection keeps trying in the background, capped so a long outage does
         not become a reconnect storm when it ends. */
      retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
    })

    /* ⚠️ `ioredis` emits `error` on every failed reconnect. An `EventEmitter`
       with no `error` listener *throws* — an unhandled 'error' event takes the
       whole process down. So this listener is load-bearing even though its body
       is only logging: without it, a Redis outage kills the API. */
    this.client.on('error', (cause: Error) => {
      this.markUnreachable(cause)
    })
    this.client.on('ready', () => {
      if (!this.reachable) this.logger.log('Redis connection restored')
      this.reachable = true
    })

    /* Fire-and-forget: a failure here is already handled by the listener above,
       and the API must start whether or not Redis is up. */
    void this.client.connect().catch(() => undefined)
  }

  async onModuleDestroy(): Promise<void> {
    /* `quit` waits for in-flight commands; `disconnect` drops them. Graceful
       shutdown (Step 3.2 item 8) means the former. */
    await this.client.quit().catch(() => undefined)
  }

  async get(key: string): Promise<string | null> {
    return this.attempt('get', () => this.client.get(this.qualify(key)), null)
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.attempt(
      'set',
      () => this.client.set(this.qualify(key), value, 'EX', ttlSeconds),
      null,
    )
  }

  async del(keys: readonly string[]): Promise<number> {
    if (keys.length === 0) return 0

    return this.attempt('del', () => this.client.del(...keys.map((key) => this.qualify(key))), 0)
  }

  /**
   * ⚠️ `SCAN`, never `KEYS`. `KEYS` blocks the single Redis thread for the whole
   * traversal of the keyspace; on a shared instance that is somebody else's
   * outage. `SCAN` gives no snapshot guarantee in exchange — a key added during
   * the traversal may or may not appear — which is fine for invalidation and
   * would not be for anything that needs a complete set.
   */
  async scan(pattern: string): Promise<string[]> {
    const qualified = this.qualify(pattern)
    const found: string[] = []
    let cursor = '0'

    try {
      do {
        const [next, batch] = await this.client.scan(
          cursor,
          'MATCH',
          qualified,
          'COUNT',
          SCAN_BATCH,
        )
        cursor = next
        /* Stripped back to the caller's namespace-free keys, because `del()`
           re-qualifies whatever it is given. Returning them qualified would work
           until someone passed one to `get()`. */
        found.push(...batch.map((key) => key.slice(this.namespace.length)))
      } while (cursor !== '0')
    } catch (cause) {
      this.markUnreachable(cause)
      return []
    }

    return found
  }

  /**
   * ⚠️ `INCR` and `EXPIRE … NX` in one transaction, not two round trips.
   * Sequentially — increment, then set the expiry if the result was 1 — a
   * process that dies between the two leaves a counter with no expiry, which is
   * a rate limit that never resets for that key. `NX` also means a concurrent
   * second caller cannot extend the window by re-setting the TTL, which would
   * turn a fixed window into a sliding one that never ends under load.
   *
   * Requires Redis ≥ 7.0 for the `NX` flag. Both the local `redis:7-alpine` in
   * `docker-compose.yml` and Upstash satisfy that.
   */
  async increment(key: string, ttlSeconds: number): Promise<number | null> {
    const qualified = this.qualify(key)

    try {
      const results = await this.client
        .multi()
        .incr(qualified)
        .expire(qualified, ttlSeconds, 'NX')
        .exec()

      /* `exec()` returns `null` when the transaction was discarded, and each
         entry is `[error, value]`. A caller that assumed a number here would
         report "1 request so far" during an outage — failing open silently. */
      const incremented = results?.[0]
      if (incremented === undefined) return null

      const [error, value] = incremented
      if (error !== null || typeof value !== 'number') return null

      return value
    } catch (cause) {
      this.markUnreachable(cause)
      return null
    }
  }

  async ttl(key: string): Promise<number | null> {
    const seconds = await this.attempt('ttl', () => this.client.ttl(this.qualify(key)), null)

    /* Redis answers -2 for "no such key" and -1 for "no expiry". Both mean
       "there is no countdown to report", and neither is a duration a caller
       could put in a `Retry-After` header. */
    return seconds === null || seconds < 0 ? null : seconds
  }

  async ping(): Promise<boolean> {
    return (await this.attempt('ping', () => this.client.ping(), null)) === 'PONG'
  }

  private qualify(key: string): string {
    return `${this.namespace}${key}`
  }

  /** Runs a command, converting any failure into `fallback` plus a log line. */
  private async attempt<T>(operation: string, command: () => Promise<T>, fallback: T): Promise<T> {
    try {
      const result = await command()
      if (!this.reachable) {
        this.reachable = true
        this.logger.log('Redis connection restored')
      }
      return result
    } catch (cause) {
      this.markUnreachable(cause, operation)
      return fallback
    }
  }

  /**
   * ⚠️ Logs the *transition* into unreachable, not every failed command. A dead
   * Redis fails every command on every request; logging each one buries the
   * incident under its own symptoms and, on a paid log pipeline, bills for the
   * privilege.
   */
  private markUnreachable(cause: unknown, operation?: string): void {
    if (!this.reachable) return

    this.reachable = false
    const what = operation === undefined ? 'connection' : `\`${operation}\``
    const detail = cause instanceof Error ? cause.message : String(cause)
    this.logger.warn(
      `Redis is unreachable (${what}: ${detail}). Cache reads will miss and writes will be dropped until it returns.`,
    )
  }
}
