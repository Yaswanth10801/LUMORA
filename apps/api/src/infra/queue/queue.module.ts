/**
 * Queue wiring — planner.md Slice 3, Step 3.8.
 *
 * `@Global`, because "put this work on a queue" is the same kind of cross-cutting
 * concern as caching: it will be wanted from feature modules across most of the
 * remaining slices, and listing it in each one's `imports` adds no information.
 *
 * ⚠️ Producer only. The worker process (Step 3.10) builds its own container and
 * does not import this module — `QueueService` opens `Queue` instances, which
 * write; a `Worker` reads, and mixing the two in one process is how a "slow
 * embedding job must never block a user's request" quietly becomes false.
 */

import { Global, Module } from '@nestjs/common'

import { QueueService } from './queue.service'

@Global()
@Module({
  providers: [QueueService],
  exports: [QueueService],
})
export class QueueModule {}
