import { Logger } from '@nestjs/common'

import { QUEUE, parseJobPayload } from '../../../infra/queue/job-registry'

import type { Job } from 'bullmq'

const AI_JOB_TIMEOUT_MS = 60_000

export class AiJobHandlers {
  private readonly logger = new Logger(AiJobHandlers.name)

  async handle(queue: typeof QUEUE.EMBEDDING | typeof QUEUE.REPORT, job: Job): Promise<void> {
    await withTimeout(this.dispatch(queue, job), AI_JOB_TIMEOUT_MS)
  }

  private dispatch(queue: typeof QUEUE.EMBEDDING | typeof QUEUE.REPORT, job: Job): Promise<void> {
    try {
      if (queue === QUEUE.EMBEDDING) {
        const payload = parseJobPayload(QUEUE.EMBEDDING, job.data)
        this.logger.log(
          `[${queue}] document=${payload.documentId} reason=${payload.reason} queued for AI embedding backfill`,
        )
        return Promise.resolve()
      }

      const payload = parseJobPayload(QUEUE.REPORT, job.data)
      this.logger.log(
        `[${queue}] user=${payload.userId} week=${payload.weekStarting} queued for AI batch generation`,
      )
      return Promise.resolve()
    } catch (cause) {
      if (isProviderRateLimit(cause) && job.attemptsMade < 2) {
        this.logger.warn(
          `[${queue}] provider rate-limited job=${job.id ?? '?'}; retrying instead of dead-lettering`,
        )
      }
      throw cause
    }
  }
}

function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<T>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`AI job timed out after ${String(timeoutMs)}ms`))
    }, timeoutMs)
  })
  return Promise.race([work, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
}

function isProviderRateLimit(cause: unknown): boolean {
  return cause instanceof Error && /rate.?limit/i.test(cause.message)
}
