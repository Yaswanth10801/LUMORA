import { Module } from '@nestjs/common'

import { RateLimitModule } from './common/guards/rate-limit.module'
import { PrismaModule } from './infra/prisma/prisma.module'
import { QueueModule } from './infra/queue/queue.module'
import { RedisModule } from './infra/redis/redis.module'
import { StorageModule } from './infra/storage/storage.module'
import { AiModule } from './modules/ai/ai.module'
import { AuthModule } from './modules/auth/auth.module'
import { HealthModule } from './modules/health/health.module'

/**
 * The root module. Feature modules are added here as their slices land; the
 * empty directories under `src/modules/` are the map of what is still to come.
 *
 * `PrismaModule`, `RedisModule` and `QueueModule` are `@Global`, so each is
 * imported exactly once — here — and every later module can inject their
 * services without importing anything.
 *
 * ⚠️ `StorageModule` is deliberately **not** global and is imported here only so
 * the provider exists; a module that wants to mint signed URLs must import it
 * explicitly, which keeps "who can write to another user's objects?" a grep-able
 * question. `EmailModule` is absent on purpose — sending is the worker's job
 * (`QUEUE.EMAIL`), and importing it here would put a third-party HTTP call one
 * injection away from a request handler.
 *
 * ⚠️ `RateLimitModule` is imported after `AuthModule` intentionally. Nest runs
 * `APP_GUARD` providers in registration order; `SupabaseAuthGuard` must populate
 * `request.user` before `RateLimitGuard` selects a tier, otherwise every
 * authenticated request falls back to the anonymous IP-based limit.
 */
@Module({
  imports: [
    PrismaModule,
    RedisModule,
    QueueModule,
    StorageModule,
    AuthModule,
    AiModule,
    RateLimitModule,
    HealthModule,
  ],
})
export class AppModule {}
