/**
 * Queue tests — planner.md Slice 3, Step 3.8.
 *
 * ⚠️ `bullmq` is mocked, not run. The alternative is a live Redis, which the
 * owner has not provisioned (B-001) and which would make this suite fail on a
 * laptop with Docker stopped — so the thing under test here is *our* contract:
 * that payloads are validated before they cross the process boundary, that a
 * lost enqueue is loud, that a health read is quiet, and that connections are
 * closed on shutdown. Whether BullMQ can talk to Redis is BullMQ's test.
 */

import { Logger } from '@nestjs/common'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ExternalServiceError } from '../../common/errors/app-error'
import { loadEnv, resetEnvForTesting } from '../../config/env.config'

import { JOB_DEFAULTS, QUEUE } from './job-registry'
import { QueueService } from './queue.service'

const USER = '11111111-1111-4111-8111-111111111111'

/** One fake per queue name, so tests can assert what each was asked to do. */
const instances: FakeQueue[] = []

class FakeQueue {
  readonly added: { name: string; payload: unknown; options: Record<string, unknown> }[] = []
  readonly listeners = new Map<string, (error: Error) => void>()
  closed = false
  /** Set by a test to make every command reject, as an outage would. */
  failWith: Error | undefined

  constructor(
    readonly name: string,
    readonly options: unknown,
  ) {
    instances.push(this)
  }

  add(name: string, payload: unknown, options: Record<string, unknown>): Promise<void> {
    if (this.failWith !== undefined) return Promise.reject(this.failWith)
    this.added.push({ name, payload, options })
    return Promise.resolve()
  }

  getWaitingCount(): Promise<number> {
    return this.failWith === undefined ? Promise.resolve(2) : Promise.reject(this.failWith)
  }

  getDelayedCount(): Promise<number> {
    return this.failWith === undefined ? Promise.resolve(1) : Promise.reject(this.failWith)
  }

  getFailedCount(): Promise<number> {
    return this.failWith === undefined ? Promise.resolve(7) : Promise.reject(this.failWith)
  }

  on(event: string, handler: (error: Error) => void): this {
    this.listeners.set(event, handler)
    return this
  }

  close(): Promise<void> {
    this.closed = true
    return Promise.resolve()
  }
}

vi.mock('bullmq', () => ({
  Queue: vi.fn((name: string, options: unknown) => new FakeQueue(name, options)),
}))

function installEnv(): void {
  resetEnvForTesting()
  Object.assign(process.env, {
    NODE_ENV: 'test',
    API_PORT: '3001',
    WEB_URL: 'http://localhost:5173',
    API_URL: 'http://localhost:3001',
    DATABASE_URL: 'postgresql://user:pw@host:6543/postgres',
    DIRECT_URL: 'postgresql://user:pw@host:5432/postgres',
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    SUPABASE_JWT_SECRET: 'a-test-jwt-secret-value-long-enough',
    OPENROUTER_API_KEY: 'openrouter-key',
    REDIS_URL: 'rediss://default:pw@host:6379',
    RESEND_API_KEY: 'resend-key',
  })
  loadEnv()
}

/** The most recently constructed fake for a queue name. */
function fake(name: string): FakeQueue {
  const found = instances.filter((queue) => queue.name === name).at(-1)
  if (found === undefined) throw new Error(`no queue was constructed for "${name}"`)
  return found
}

describe('QueueService', () => {
  let service: QueueService

  beforeEach(() => {
    instances.length = 0
    installEnv()
    /* Silenced, not asserted-away: several tests deliberately drive the failure
       paths, and a passing suite that prints stack traces trains people to
       ignore the output. The tests that care spy on it explicitly. */
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
    service = new QueueService()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetEnvForTesting()
  })

  it('enqueues a valid payload on the named queue', async () => {
    await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })

    expect(fake(QUEUE.EMAIL).added).toHaveLength(1)
    expect(fake(QUEUE.EMAIL).added[0]?.payload).toMatchObject({ userId: USER, template: 'welcome' })
  })

  it('applies the shared retry and retention defaults to every job', async () => {
    await service.enqueue(QUEUE.ANALYTICS, {
      userId: USER,
      event: 'lesson.completed',
      occurredAt: '2026-08-06T10:00:00.000Z',
    })

    expect(fake(QUEUE.ANALYTICS).added[0]?.options).toMatchObject({
      attempts: JOB_DEFAULTS.attempts,
      backoff: JOB_DEFAULTS.backoff,
    })
  })

  it('reuses one Queue instance per name rather than opening a connection per job', async () => {
    const payload = { documentId: USER, reason: 'created' as const }
    await service.enqueue(QUEUE.EMBEDDING, payload)
    await service.enqueue(QUEUE.EMBEDDING, payload)

    expect(instances.filter((queue) => queue.name === QUEUE.EMBEDDING)).toHaveLength(1)
  })

  it('does not construct a queue that is never used', async () => {
    await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })

    expect(instances.map((queue) => queue.name)).toEqual([QUEUE.EMAIL])
  })

  it('registers an error listener, without which a reconnect failure kills the process', async () => {
    await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })

    expect(fake(QUEUE.EMAIL).listeners.has('error')).toBe(true)
    expect(() => fake(QUEUE.EMAIL).listeners.get('error')?.(new Error('ECONNRESET'))).not.toThrow()
  })

  describe('options', () => {
    it('passes a jobId through, because that is the idempotency key', async () => {
      await service.enqueue(
        QUEUE.EMAIL,
        { userId: USER, template: 'welcome', variables: {} },
        { jobId: `welcome:${USER}` },
      )

      expect(fake(QUEUE.EMAIL).added[0]?.options.jobId).toBe(`welcome:${USER}`)
    })

    it('omits absent options rather than sending undefined, which BullMQ reads as a value', async () => {
      await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })

      const options = fake(QUEUE.EMAIL).added[0]?.options ?? {}
      expect('jobId' in options).toBe(false)
      expect('delay' in options).toBe(false)
      expect('priority' in options).toBe(false)
    })

    it('translates delayMs to BullMQ’s delay', async () => {
      await service.enqueue(
        QUEUE.REPORT,
        { userId: USER, weekStarting: '2026-08-03' },
        { delayMs: 60_000 },
      )

      expect(fake(QUEUE.REPORT).added[0]?.options.delay).toBe(60_000)
    })
  })

  describe('payload validation', () => {
    /* ⚠️ These reject at enqueue time on purpose. The same check runs in the
       worker, but there it fires in a different process, after two retries, with
       nothing left to say which request built the payload. */
    it('rejects a payload missing a required field', async () => {
      await expect(
        service.enqueue(QUEUE.TRANSCRIPT, { resourceId: USER } as never),
      ).rejects.toThrow()
    })

    it('rejects an id that is not a uuid', async () => {
      await expect(
        service.enqueue(QUEUE.EMAIL, { userId: 'not-a-uuid', template: 'welcome', variables: {} }),
      ).rejects.toThrow()
    })

    it('rejects an unknown email template', async () => {
      await expect(
        service.enqueue(QUEUE.EMAIL, {
          userId: USER,
          template: 'password-hint' as never,
          variables: {},
        }),
      ).rejects.toThrow()
    })

    it('does not reach the queue at all when the payload is invalid', async () => {
      await expect(service.enqueue(QUEUE.TRANSCRIPT, {} as never)).rejects.toThrow()

      expect(instances).toHaveLength(0)
    })

    it('fills a defaulted field so the worker never sees it absent', async () => {
      await service.enqueue(QUEUE.EMBEDDING, { documentId: USER } as never)

      expect(fake(QUEUE.EMBEDDING).added[0]?.payload).toMatchObject({ reason: 'created' })
    })
  })

  /**
   * ⚠️ The deliberate inverse of `CacheService`. A cache miss costs a query; a
   * dropped enqueue costs the work itself, with no other record that it was ever
   * asked for.
   */
  describe('when Redis is unreachable', () => {
    it('throws rather than silently dropping the job', async () => {
      await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })
      fake(QUEUE.EMAIL).failWith = new Error('ECONNREFUSED')

      await expect(
        service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'verify-email', variables: {} }),
      ).rejects.toBeInstanceOf(ExternalServiceError)
    })

    it('logs the loss even though it also throws, so a catching caller cannot erase it', async () => {
      const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
      await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })
      fake(QUEUE.EMAIL).failWith = new Error('ECONNREFUSED')

      await service
        .enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })
        .catch(() => undefined)

      expect(error).toHaveBeenCalled()
    })

    it('reports zero depth instead of failing a health check', async () => {
      await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })
      fake(QUEUE.EMAIL).failWith = new Error('ECONNREFUSED')

      await expect(service.depth(QUEUE.EMAIL)).resolves.toEqual({
        waiting: 0,
        delayed: 0,
        failed: 0,
      })
    })
  })

  describe('depth', () => {
    it('reports waiting, delayed and failed counts', async () => {
      await expect(service.depth(QUEUE.EMAIL)).resolves.toEqual({
        waiting: 2,
        delayed: 1,
        failed: 7,
      })
    })
  })

  describe('shutdown', () => {
    it('closes every open queue, without which the process never exits', async () => {
      await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })
      await service.enqueue(QUEUE.REPORT, { userId: USER, weekStarting: '2026-08-03' })

      await service.onModuleDestroy()

      expect(instances.every((queue) => queue.closed)).toBe(true)
    })

    it('does not reject when a close fails, because shutdown has nothing left to retry with', async () => {
      await service.enqueue(QUEUE.EMAIL, { userId: USER, template: 'welcome', variables: {} })
      vi.spyOn(fake(QUEUE.EMAIL), 'close').mockRejectedValue(new Error('already closed'))

      await expect(service.onModuleDestroy()).resolves.toBeUndefined()
    })
  })
})
