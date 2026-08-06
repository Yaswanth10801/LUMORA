/**
 * BullMQ queues — planner.md Slice 3, Step 3.8 (`src/infra/queue/`).
 *
 * The producer half. Consumers are Step 3.10's, in a separate process — "a slow
 * embedding job must never block a user's request".
 *
 * ⚠️ This class fails **loudly**, which is the exact opposite of `CacheService`
 * next door, and the difference is deliberate rather than inconsistent. A cache
 * miss costs a database query; a dropped enqueue costs the work itself — an
 * email never sent, a document never embedded — with nothing anywhere to say it
 * happened. So a failed `enqueue` throws, and the caller decides whether that is
 * worth a 500 or worth swallowing. What it must not be is invisible.
 */

import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common'
import { Queue } from 'bullmq'

import { ExternalServiceError } from '../../common/errors/app-error'
import { getEnv } from '../../config/env.config'

import { JOB_DEFAULTS, type JobPayload, type QueueName, parseJobPayload } from './job-registry'

export interface EnqueueOptions {
  /**
   * ⚠️ The idempotency key, and the cheapest way to satisfy Step 3.10's "safe to
   * run twice". BullMQ silently ignores an add whose `jobId` is already present,
   * so `welcome-email:<userId>` cannot produce two welcome emails however many
   * times the handler retries or the request is replayed.
   *
   * ⚠️ It only holds while the job is *retained*, and `removeOnComplete` drops
   * successes after an hour by design — so this prevents duplicates from
   * retries and races, not from an action deliberately repeated tomorrow. For
   * that, the check belongs in the database.
   */
  jobId?: string
  /** Delay before the job becomes available, in milliseconds. */
  delayMs?: number
  /** Higher runs first. Default 0; reserve non-zero for genuinely urgent work. */
  priority?: number
}

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name)
  private readonly queues = new Map<QueueName, Queue>()
  private readonly connection: { url: string }

  constructor() {
    this.connection = { url: getEnv().REDIS_URL }
  }

  /**
   * Adds a job.
   *
   * ⚠️ The payload is validated against the registry **here**, in the producer,
   * even though the worker validates it again. Rejecting at enqueue time means
   * the stack trace points at the code that built the bad payload. Rejecting
   * only at consume time means it points at a worker, three retries later,
   * having lost every trace of which request caused it.
   */
  async enqueue<Q extends QueueName>(
    name: Q,
    payload: JobPayload<Q>,
    options: EnqueueOptions = {},
  ): Promise<void> {
    const validated = parseJobPayload(name, payload)

    try {
      await this.queueFor(name).add(name, validated, {
        ...JOB_DEFAULTS,
        ...(options.jobId === undefined ? {} : { jobId: options.jobId }),
        ...(options.delayMs === undefined ? {} : { delay: options.delayMs }),
        ...(options.priority === undefined ? {} : { priority: options.priority }),
      })
    } catch (cause) {
      /* Logged here as well as thrown, because a caller that catches this to
         avoid failing a request would otherwise erase the only record that work
         was lost. */
      this.logger.error(
        `Failed to enqueue on "${name}" — this job is lost`,
        cause instanceof Error ? cause.stack : String(cause),
      )
      throw new ExternalServiceError('queue', cause)
    }
  }

  /**
   * How many jobs are waiting, delayed, or failed — for `/health/deep`
   * (Step 3.11).
   *
   * ⚠️ Returns zeroes rather than throwing when Redis is unreachable. This one
   * *is* a read that degrades: a health endpoint that 500s tells an operator
   * less than one that answers, and Redis reachability is reported separately by
   * `/health/ready` anyway.
   */
  async depth(name: QueueName): Promise<{ waiting: number; delayed: number; failed: number }> {
    try {
      const queue = this.queueFor(name)
      const [waiting, delayed, failed] = await Promise.all([
        queue.getWaitingCount(),
        queue.getDelayedCount(),
        queue.getFailedCount(),
      ])

      return { waiting, delayed, failed }
    } catch {
      return { waiting: 0, delayed: 0, failed: 0 }
    }
  }

  async onModuleDestroy(): Promise<void> {
    /* Each `Queue` owns an ioredis connection. Left open, the process does not
       exit — which turns a graceful shutdown into a SIGKILL after the platform's
       timeout, mid-request. */
    await Promise.all(
      [...this.queues.values()].map((queue) => queue.close().catch(() => undefined)),
    )
    this.queues.clear()
  }

  /**
   * ⚠️ Lazily created and cached. A `Queue` opens a Redis connection on
   * construction, so building all five eagerly would mean five connections in
   * every process that imports this — including the API, which enqueues to two
   * of them, and every test that instantiates the service.
   */
  private queueFor(name: QueueName): Queue {
    const existing = this.queues.get(name)
    if (existing !== undefined) return existing

    const queue = new Queue(name, {
      connection: {
        url: this.connection.url,
        /* ⚠️ Required by BullMQ, not a preference — it uses blocking commands
           (`BRPOPLPUSH`) that must not be aborted by a retry limit, and refuses
           to start otherwise. Note this is the opposite of `RedisService`'s
           fail-fast setting, which is correct there and would be wrong here. */
        maxRetriesPerRequest: null,
      },
    })

    /* Same reasoning as `RedisService`: an EventEmitter with no `error` listener
       throws, so an unhandled reconnect error would take the process down. */
    queue.on('error', (cause: Error) => {
      this.logger.warn(`Queue "${name}" connection error: ${cause.message}`)
    })

    this.queues.set(name, queue)
    return queue
  }
}
