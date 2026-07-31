import { Global, Module } from '@nestjs/common'

import { PrismaService } from './prisma.service'

/**
 * ⚠️ `@Global` on purpose, which is normally worth arguing about. The case for
 * it here: there is exactly one connection pool, it takes no per-module
 * configuration, and every feature module from Slice 5 onward needs it. Making
 * fifteen modules import the same dependency would be ceremony that catches no
 * bug. Adapters that *do* vary by caller — the queue, email — will not be
 * global.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
