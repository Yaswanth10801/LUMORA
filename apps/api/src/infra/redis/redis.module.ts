/**
 * Redis wiring — planner.md Slice 3, Step 3.8.
 *
 * `@Global`, like `PrismaModule` and for the same reason: caching is a
 * cross-cutting concern that would otherwise appear in the `imports` of nearly
 * every feature module, which is noise rather than information. The thing worth
 * making explicit is who can *bypass* row-level security (`SupabaseModule`,
 * deliberately not global), not who can cache.
 *
 * ⚠️ `REDIS_CLIENT` resolves to the same `RedisService` instance that is
 * exported directly — `useExisting`, not `useClass`. Two providers would mean
 * two `ioredis` connections, two sets of event listeners, and a `quit()` in
 * `onModuleDestroy` that closes one of them.
 */

import { Global, Module } from '@nestjs/common'

import { CacheService } from './cache.service'
import { REDIS_CLIENT } from './redis.client'
import { RedisService } from './redis.service'

@Global()
@Module({
  providers: [RedisService, { provide: REDIS_CLIENT, useExisting: RedisService }, CacheService],
  exports: [CacheService, RedisService, REDIS_CLIENT],
})
export class RedisModule {}
