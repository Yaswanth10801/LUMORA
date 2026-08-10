/**
 * Background worker runner — planner.md Slice 3, Step 3.10.
 *
 * Manages one BullMQ `Worker` per queue. Each processor is a stub that logs
 * start/finish/duration; real business logic arrives with the feature slice that
 * owns the queue (transcript: Slice 6, embedding: Slice 7, analytics/report:
 * Slice 10, email: Step 3.8's `EmailService`).
 *
 * ⚠️ This class does NOT import NestJS application bootstrapping (`NestFactory`,
 * `AppModule`, etc.). It runs as a standalone process beside the API, not inside
 * it. If it grows large enough to need DI, `NestFactory.createApplicationContext`
 * is the right next step.
 *
 * ⚠️ Each `Worker` gets its own connection via `connectionFactory`. BullMQ Workers
 * use blocking Redis commands (`BRPOPLPUSH`) and must not share a connection
 * instance with the Queue producer or with each other.
 */

import { Logger } from '@nestjs/common'
import { Worker } from 'bullmq'

import { QUEUE, type QueueName } from '../infra/queue/job-registry'
import { AiJobHandlers } from '../modules/ai/jobs/ai-job-handlers'

import type { ConnectionOptions, Job } from 'bullmq'

export type ConnectionFactory = () => ConnectionOptions

export class WorkerRunner {
  private readonly logger = new Logger(WorkerRunner.name)
  private readonly aiJobs = new AiJobHandlers()
  private readonly workers: Worker[] = []

  /**
   * @param connectionFactory Returns fresh connection options for each worker.
   * Called once per queue; each `Worker` manages its own internal ioredis
   * connection from those options.
   */
  constructor(private readonly connectionFactory: ConnectionFactory) {}

  /** Spawns one `Worker` per queue. Call exactly once per process. */
  start(): void {
    for (const name of Object.values(QUEUE) as QueueName[]) {
      this.spawnWorker(name)
    }
    this.logger.log(`Workers running for queues: ${Object.values(QUEUE).join(', ')}`)
  }

  /**
   * Closes all workers gracefully, waiting for in-flight jobs to finish.
   * Mirrors `QueueService.onModuleDestroy` so both sides drain cleanly.
   */
  async stop(): Promise<void> {
    await Promise.all(this.workers.map((w) => w.close()))
    this.logger.log('All workers stopped')
  }

  private spawnWorker(name: QueueName): void {
    const worker = new Worker(name, this.makeProcessor(name), {
      connection: this.connectionFactory(),
      concurrency: 5,
    })

    // ⚠️ Required: an EventEmitter with no `error` listener throws on
    // connection failure, taking the entire process down.
    worker.on('error', (cause: Error) => {
      this.logger.error(`[${name}] worker connection error: ${cause.message}`)
    })

    this.workers.push(worker)
  }

  /**
   * Returns a BullMQ processor for one queue. Currently a stub — it logs
   * start/finish/duration and does no real work. Each consumer slot is
   * replaced by its feature slice:
   *
   * | Queue       | Slice |
   * |-------------|-------|
   * | transcript  | 6     |
   * | embedding   | 7     |
   * | analytics   | 10    |
   * | email       | 3.8 (EmailService, pending O-001) |
   * | report      | 10    |
   *
   * ⚠️ Must be `async` even though it currently returns immediately. BullMQ
   * marks a job successful when the returned promise resolves; a synchronous
   * return is a subtle invariant violation that can cause scheduling issues.
   */
  private makeProcessor(name: QueueName) {
    return async (job: Job): Promise<void> => {
      const start = Date.now()
      this.logger.log(
        `[${name}] job=${job.id ?? '?'} attempt=${String(job.attemptsMade + 1)} starting`,
      )

      try {
        await this.run(name, job)
        const ms = Date.now() - start
        this.logger.log(`[${name}] job=${job.id ?? '?'} finished in ${String(ms)}ms`)
      } catch (cause) {
        const ms = Date.now() - start
        this.logger.error(
          `[${name}] job=${job.id ?? '?'} failed after ${String(ms)}ms`,
          cause instanceof Error ? cause.stack : String(cause),
        )
        throw cause // re-throw: BullMQ marks the job failed and applies backoff
      }
    }
  }

  private async run(name: QueueName, job: Job): Promise<void> {
    if (name === QUEUE.EMBEDDING || name === QUEUE.REPORT) {
      await this.aiJobs.handle(name, job)
    }
  }
}
