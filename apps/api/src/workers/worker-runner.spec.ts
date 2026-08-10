/**
 * Tests for WorkerRunner — planner.md Slice 3, Step 3.10.
 *
 * BullMQ's `Worker` class is mocked at the module level so no Redis connection
 * is opened during tests. The mock captures the processor function so each test
 * can invoke it directly and assert on its log output and error-propagation
 * behaviour.
 */

import { Logger } from '@nestjs/common'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { QUEUE } from '../infra/queue/job-registry'

import { WorkerRunner } from './worker-runner'

import type { ConnectionOptions, Job } from 'bullmq'

// ── Fake Worker ───────────────────────────────────────────────────────────────

type Processor = (job: Job) => Promise<void>

type ErrorHandler = (cause: Error) => void

class FakeWorker {
  readonly name: string
  readonly processor: Processor
  readonly connection: ConnectionOptions
  private errorHandlers: ErrorHandler[] = []
  closed = false

  constructor(name: string, processor: Processor, opts: { connection: ConnectionOptions }) {
    this.name = name
    this.processor = processor
    this.connection = opts.connection
  }

  on(event: string, handler: ErrorHandler): this {
    if (event === 'error') this.errorHandlers.push(handler)
    return this
  }

  emitError(cause: Error): void {
    for (const h of this.errorHandlers) h(cause)
  }

  close(): Promise<void> {
    this.closed = true
    return Promise.resolve()
  }
}

/** All workers created since the last `beforeEach`. */
const spawned: FakeWorker[] = []

vi.mock('bullmq', () => ({
  Worker: vi.fn((name: string, processor: Processor, opts: { connection: ConnectionOptions }) => {
    const w = new FakeWorker(name, processor, opts)
    spawned.push(w)
    return w
  }),
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeJob(id = 'job-1', attemptsMade = 0, data: unknown = {}): Job {
  return { id, attemptsMade, data } as unknown as Job
}

function makeRunner(): WorkerRunner {
  return new WorkerRunner(() => ({ url: 'redis://localhost:6379', maxRetriesPerRequest: null }))
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

let logSpy: ReturnType<typeof vi.spyOn>
let errorSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  spawned.length = 0
  logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined)
  errorSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('WorkerRunner', () => {
  describe('start()', () => {
    it('spawns exactly one Worker per queue (5 total)', () => {
      const runner = makeRunner()
      runner.start()

      expect(spawned).toHaveLength(5)
      const names = spawned.map((w) => w.name)
      expect(names).toContain(QUEUE.TRANSCRIPT)
      expect(names).toContain(QUEUE.EMBEDDING)
      expect(names).toContain(QUEUE.ANALYTICS)
      expect(names).toContain(QUEUE.EMAIL)
      expect(names).toContain(QUEUE.REPORT)
    })

    it('passes connection options from the factory to each worker', () => {
      const factory = vi.fn(() => ({
        url: 'redis://custom:6379',
        maxRetriesPerRequest: null,
      }))
      const runner = new WorkerRunner(factory)
      runner.start()

      expect(factory).toHaveBeenCalledTimes(5)
      for (const w of spawned) {
        expect(w.connection).toStrictEqual({
          url: 'redis://custom:6379',
          maxRetriesPerRequest: null,
        })
      }
    })

    it('attaches an error listener to every spawned worker', () => {
      const runner = makeRunner()
      runner.start()

      for (const w of spawned) {
        // Emitting an error should log it without crashing
        expect(() => {
          w.emitError(new Error('connection reset'))
        }).not.toThrow()
      }
    })

    it('logs that all workers are running', () => {
      const runner = makeRunner()
      runner.start()

      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('Workers running for queues:'))
    })
  })

  describe('error event', () => {
    it('logs the error message without rethrowing', () => {
      const runner = makeRunner()
      runner.start()
      const first = spawned[0]!

      first.emitError(new Error('ECONNRESET'))

      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('connection error: ECONNRESET'))
    })
  })

  describe('processor', () => {
    it('logs a "starting" line with job id and attempt number', async () => {
      const runner = makeRunner()
      runner.start()
      const w = spawned.find((x) => x.name === QUEUE.EMAIL)!

      await w.processor(makeJob('j-1', 0))

      expect(logSpy).toHaveBeenCalledWith(expect.stringMatching(/job=j-1.*attempt=1/))
    })

    it('logs a "finished" line after successful processing', async () => {
      const runner = makeRunner()
      runner.start()
      const w = spawned.find((x) => x.name === QUEUE.EMBEDDING)!

      await w.processor(
        makeJob('j-2', 1, {
          documentId: 'c0ffee00-0000-4000-8000-000000000002',
          reason: 'created',
        }),
      )

      expect(logSpy).toHaveBeenCalledWith(expect.stringMatching(/job=j-2.*finished in \d+ms/))
    })

    it('logs attempt+1 (not raw attemptsMade)', async () => {
      const runner = makeRunner()
      runner.start()
      const w = spawned.find((x) => x.name === QUEUE.TRANSCRIPT)!

      await w.processor(makeJob('j-3', 2)) // third attempt → should log attempt=3

      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('attempt=3'))
    })

    it('uses "?" when job.id is undefined', async () => {
      const runner = makeRunner()
      runner.start()
      const w = spawned.find((x) => x.name === QUEUE.ANALYTICS)!
      const jobWithoutId = { id: undefined, attemptsMade: 0, data: {} } as unknown as Job

      await w.processor(jobWithoutId)

      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('job=?'))
    })

    it('resolves without throwing for a successful stub job', async () => {
      const runner = makeRunner()
      runner.start()
      const w = spawned[0]!

      await expect(w.processor(makeJob())).resolves.toBeUndefined()
    })

    it('validates AI embedding job payloads before work starts', async () => {
      const runner = makeRunner()
      runner.start()
      const w = spawned.find((x) => x.name === QUEUE.EMBEDDING)!

      await expect(w.processor(makeJob('bad-ai-job'))).rejects.toThrow()
    })
  })

  describe('stop()', () => {
    it('closes every spawned worker', async () => {
      const runner = makeRunner()
      runner.start()

      await runner.stop()

      for (const w of spawned) {
        expect(w.closed).toBe(true)
      }
    })

    it('logs that all workers are stopped', async () => {
      const runner = makeRunner()
      runner.start()
      await runner.stop()

      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('workers stopped'))
    })

    it('resolves even when no workers have been started', async () => {
      const runner = makeRunner()
      await expect(runner.stop()).resolves.toBeUndefined()
    })
  })
})
