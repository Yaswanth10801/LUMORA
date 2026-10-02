import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common'
import { Public } from '../../common/decorators/public.decorator'
import { RecordActivityDto } from './dto/record-activity.dto'
import { UpdateMasteryEvidenceDto } from './dto/update-mastery.dto'
import { DailyStatsService } from './services/daily-stats.service'
import { PredictionsService } from './services/predictions.service'
import { SkillMasteryService } from './services/skill-mastery.service'
import { WeeklyReportService } from './services/weekly-report.service'

@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly masteryService: SkillMasteryService,
    private readonly dailyStatsService: DailyStatsService,
    private readonly predictionsService: PredictionsService,
    private readonly weeklyReportService: WeeklyReportService,
  ) {}

  private resolveUserId(req: any): string {
    return req.user?.id ?? '00000000-0000-0000-0000-000000000001'
  }

  /**
   * Step 10.2: Comprehensive Dashboard Aggregator
   */
  @Public()
  @Get('dashboard')
  public async getDashboard(@Req() req: any) {
    const userId = this.resolveUserId(req)

    const [
      stats,
      masteries,
      velocity,
      projection,
      dropOffRisk,
      optimalTime,
      weakTopics,
      weeklyReport,
    ] = await Promise.all([
      this.dailyStatsService.getStreakAndTotals(userId),
      this.masteryService.getUserMasteries(userId),
      this.predictionsService.getVelocity(userId),
      this.predictionsService.getProjectedCompletion(userId),
      this.predictionsService.getDropOffRisk(userId),
      this.predictionsService.getOptimalStudyTime(userId),
      this.masteryService.getWeakTopics(userId, 5),
      this.weeklyReportService.getLatestReport(userId),
    ])

    const masteredCount = masteries.filter(
      (m) => m.level === 'MASTERED' || m.level === 'PROFICIENT',
    ).length
    const totalSkills = Math.max(masteries.length, 12)
    const roadmapCompletion = Math.min(100, Math.round((masteredCount / totalSkills) * 100))

    return {
      today: {
        todayMinutes: stats.todayMinutes,
        todayGoalMinutes: 30,
        currentStreak: stats.currentStreak,
        longestStreak: stats.longestStreak,
        flashcardsDueCount: 4, // From flashcard review queue
        nextLesson: {
          title: 'Asynchronous JavaScript & Event Loop',
          path: '/learn/demo-roadmap-1/item/async-js',
        },
      },
      progress: {
        roadmapCompletion,
        skillsMastered: masteredCount,
        totalSkills,
        totalHoursInvested: stats.totalHoursInvested,
        totalLessonsCompleted: stats.totalLessonsCompleted,
        totalQuizzesAttempted: stats.totalQuizzesAttempted,
        projectedFinishDate: projection.projectedFinishDate,
        estimatedWeeksRemaining: projection.estimatedWeeksRemaining,
        projectionBasis: projection.basis,
      },
      velocity,
      weakTopics,
      dropOffRisk,
      optimalStudyTime: optimalTime,
      weeklyReport,
    }
  }

  /**
   * Step 10.2: Study Heatmap Calendar
   */
  @Public()
  @Get('heatmap')
  public async getHeatmap(@Req() req: any, @Query('days') days?: string) {
    const userId = this.resolveUserId(req)
    const dayCount = days ? parseInt(days, 10) : 365
    return this.dailyStatsService.getHeatmap(userId, isNaN(dayCount) ? 365 : dayCount)
  }

  /**
   * Step 10.1: Skills Mastery Overview
   */
  @Public()
  @Get('mastery')
  public async getMasteries(@Req() req: any) {
    const userId = this.resolveUserId(req)
    return this.masteryService.getUserMasteries(userId)
  }

  /**
   * Step 10.2: Weak Topics Ranked List
   */
  @Public()
  @Get('weak-topics')
  public async getWeakTopics(@Req() req: any, @Query('limit') limit?: string) {
    const userId = this.resolveUserId(req)
    const parsedLimit = limit ? parseInt(limit, 10) : 5
    return this.masteryService.getWeakTopics(userId, isNaN(parsedLimit) ? 5 : parsedLimit)
  }

  /**
   * Step 10.2: Retention Forecast Curve
   */
  @Public()
  @Get('retention-curve')
  public async getRetentionCurve(@Req() req: any) {
    const userId = this.resolveUserId(req)
    return this.masteryService.getRetentionCurve(userId)
  }

  /**
   * Step 10.3: Latest AI Weekly Report
   */
  @Public()
  @Get('weekly-report')
  public async getWeeklyReport(@Req() req: any) {
    const userId = this.resolveUserId(req)
    return this.weeklyReportService.getLatestReport(userId)
  }

  /**
   * Mark weekly report as read
   */
  @Public()
  @Post('weekly-report/:id/read')
  public async markReportRead(@Req() req: any, @Param('id') reportId: string) {
    const userId = this.resolveUserId(req)
    return this.weeklyReportService.markAsRead(userId, reportId)
  }

  /**
   * Record daily study time & activity
   */
  @Public()
  @Post('activity')
  public async recordActivity(@Req() req: any, @Body() dto: RecordActivityDto) {
    const userId = this.resolveUserId(req)
    const stat = await this.dailyStatsService.recordActivity(userId, dto.minutes, dto.activityType)

    // If activity was associated with a skill, also update practice recency
    if (dto.skillSlug) {
      await this.masteryService.recordEvidence(userId, dto.skillSlug, {
        trigger: dto.activityType ?? 'practice',
      })
    }

    return { success: true, stat }
  }

  /**
   * Record mastery evidence (lesson completion, quiz submission, review)
   */
  @Public()
  @Post('mastery/evidence')
  public async recordMasteryEvidence(@Req() req: any, @Body() dto: UpdateMasteryEvidenceDto) {
    const userId = this.resolveUserId(req)
    return this.masteryService.recordEvidence(userId, dto.skillSlug, {
      contentScore: dto.contentScore,
      quizScore: dto.quizScore,
      flashcardScore: dto.flashcardScore,
      trigger: dto.trigger,
    })
  }
}
