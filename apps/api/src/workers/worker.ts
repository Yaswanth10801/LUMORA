/**
 * Worker process entry point — planner.md Slice 3, Step 3.10.
 *
 * Start with:
 *   pnpm dev:worker          (tsx watch, development)
 *   node dist/workers/worker.js  (production, after `nest build`)
 *
 * ⚠️ This is NOT the NestJS API. It is a second, long-running Node process that
 * drains the BullMQ queues. "A slow embedding job must never block a user's
 * request" (planner). Keeping the processes separate also means the worker can
 * be scaled independently of the API, and a worker crash cannot take the API
 * with it.
 */

import 'reflect-metadata'
import { Logger } from '@nestjs/common'

import { getEnv } from '../config/env.config'

import { WorkerRunner } from './worker-runner'

const logger = new Logger('WorkerBootstrap')

function bootstrap(): void {
  const { REDIS_URL } = getEnv()

  const runner = new WorkerRunner(() => ({
    url: REDIS_URL,
    // ⚠️ Required by BullMQ: Worker uses blocking Redis commands that must not
    // be aborted by a client-side retry limit. See queue.service.ts for the
    // same annotation on the Queue producer side.
    maxRetriesPerRequest: null,
  }))

  runner.start()
  logger.log('Worker process ready')

  // Graceful shutdown: wait for in-flight jobs to finish before exiting.
  // `process.once` rather than `process.on` so a second signal kills immediately.
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      logger.log(`${signal} received — draining workers`)
      void runner.stop().then(() => {
        process.exit(0)
      })
    })
  }
}

try {
  bootstrap()
} catch (cause: unknown) {
  logger.error('Worker failed to start', cause instanceof Error ? cause.stack : String(cause))
  process.exit(1)
}
