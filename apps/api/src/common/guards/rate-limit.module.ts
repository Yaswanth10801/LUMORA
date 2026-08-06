/**
 * Rate-limiting wiring — planner.md Slice 3, Step 3.9.
 *
 * ⚠️ This module must be imported **after** `AuthModule` in `AppModule`. Nest
 * collects `APP_GUARD` providers in import order, so `SupabaseAuthGuard` must
 * have already populated `request.user` before `RateLimitGuard` runs;
 * otherwise every authenticated-tier check would see no user and fall back to
 * the anonymous tier, giving every authenticated user the lower IP-based limit.
 *
 * Not `@Global()` — the `APP_GUARD` registration already makes the guard
 * application-wide. `@Global()` would only expose `RateLimitService` for
 * direct injection, and nothing outside this module needs to call it.
 */

import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'

import { RateLimitGuard } from './rate-limit.guard'
import { RateLimitService } from './rate-limit.service'

@Module({
  providers: [RateLimitService, { provide: APP_GUARD, useClass: RateLimitGuard }],
})
export class RateLimitModule {}
