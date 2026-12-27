import { Module } from '@nestjs/common'

import { RateLimitModule } from './common/guards/rate-limit.module'
import { PrismaModule } from './infra/prisma/prisma.module'
import { QueueModule } from './infra/queue/queue.module'
import { RedisModule } from './infra/redis/redis.module'
import { StorageModule } from './infra/storage/storage.module'
import { AiModule } from './modules/ai/ai.module'
import { AnalyticsModule } from './modules/analytics/analytics.module'
import { AuthModule } from './modules/auth/auth.module'
import { ContentModule } from './modules/content/content.module'
import { CurriculumModule } from './modules/curriculum/curriculum.module'
import { HealthModule } from './modules/health/health.module'
import { KnowledgeModule } from './modules/knowledge/knowledge.module'
import { TutorModule } from './modules/tutor/tutor.module'
import { WorkspaceModule } from './modules/workspace/workspace.module'

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    QueueModule,
    StorageModule,
    AuthModule,
    AiModule,
    AnalyticsModule,
    CurriculumModule,
    ContentModule,
    KnowledgeModule,
    TutorModule,
    WorkspaceModule,
    RateLimitModule,
    HealthModule,
  ],
})
export class AppModule {}
