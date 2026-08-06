/**
 * Storage wiring — planner.md Slice 3, Step 3.8.
 *
 * Not `@Global`, for the same reason as `SupabaseModule`: `StorageService`
 * carries the service-role key, and a module that wants the ability to mint
 * signed URLs over every user's objects should have to say so in its `imports`.
 * That keeps "who can issue a write capability?" a question `grep` answers.
 */

import { Module } from '@nestjs/common'

import { StorageService } from './storage.service'

@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
