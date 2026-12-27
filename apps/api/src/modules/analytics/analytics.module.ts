import { Module } from '@nestjs/common'

import { PrismaModule } from '../../infra/prisma/prisma.module'

import { AnalyticsController } from './analytics.controller'
import { DailyStatsService } from './services/daily-stats.service'
import { PredictionsService } from './services/predictions.service'
import { SkillMasteryService } from './services/skill-mastery.service'
import { WeeklyReportService } from './services/weekly-report.service'

@Module({
  imports: [PrismaModule],
  controllers: [AnalyticsController],
  providers: [SkillMasteryService, DailyStatsService, PredictionsService, WeeklyReportService],
  exports: [SkillMasteryService, DailyStatsService, PredictionsService, WeeklyReportService],
})
export class AnalyticsModule {}
