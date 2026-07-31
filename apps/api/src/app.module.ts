import { Module } from '@nestjs/common'

import { PrismaModule } from './infra/prisma/prisma.module'
import { AuthModule } from './modules/auth/auth.module'
import { HealthModule } from './modules/health/health.module'

/**
 * The root module. Feature modules are added here as their slices land; the
 * empty directories under `src/modules/` are the map of what is still to come.
 *
 * `PrismaModule` is `@Global`, so it is imported exactly once — here — and every
 * later module can inject `PrismaService` without importing anything.
 *
 * ⚠️ `AuthModule` registers two `APP_GUARD` providers, so importing it protects
 * every route in every module listed here — including modules added later, and
 * including routes whose authors never think about authentication. Removing it
 * from this list silently opens the entire API; there is no test that could tell
 * you, because every request would simply start succeeding.
 */
@Module({
  imports: [PrismaModule, AuthModule, HealthModule],
})
export class AppModule {}
