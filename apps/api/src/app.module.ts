import { Module } from '@nestjs/common'

import { PrismaModule } from './infra/prisma/prisma.module'
import { QueueModule } from './infra/queue/queue.module'
import { RedisModule } from './infra/redis/redis.module'
import { StorageModule } from './infra/storage/storage.module'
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
 * ⚠️ `AuthModule` registers two `APP_GUARD` providers, so importing it protects
 * every route in every module listed here — including modules added later, and
 * including routes whose authors never think about authentication. Removing it
 * from this list silently opens the entire API; there is no test that could tell
 * you, because every request would simply start succeeding.
 */
@Module({
  imports: [PrismaModule, RedisModule, QueueModule, StorageModule, AuthModule, HealthModule],
})
export class AppModule {}
