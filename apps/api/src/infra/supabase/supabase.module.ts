/**
 * Supabase adapter wiring — planner.md Slice 3, Step 3.8.
 *
 * Not `@Global()`, unlike `PrismaModule`. Almost nothing should be able to reach
 * the service-role key, so a module that wants it has to say so in its
 * `imports` — which makes "who can bypass row-level security?" a question
 * `grep` can answer.
 */

import { Module } from '@nestjs/common'

import { SupabaseAdminService } from './supabase-admin.service'

@Module({
  providers: [SupabaseAdminService],
  exports: [SupabaseAdminService],
})
export class SupabaseModule {}
