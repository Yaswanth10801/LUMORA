import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common'

import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { PrismaService } from '../../infra/prisma/prisma.service'

import { RecordActivityDto } from './dto/record-activity.dto'
import { UpdateMasteryEvidenceDto } from './dto/update-mastery.dto'
import { DailyStatsService } from './services/daily-stats.service'
import { PredictionsService } from './services/predictions.service'
import { SkillMasteryService } from './services/skill-mastery.service'
import { WeeklyReportService } from './services/weekly-report.service'

interface AnalyticsRequest {
  headers?: Record<string, string | string[] | undefined>
  query?: Record<string, string | string[] | undefined>
}

function getStringParam(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value
  return first && first.length > 0 ? first : undefined
}

function nonZeroOrUndefined(value: number | null | undefined): number | undefined {
  if (value) return value
  return undefined
}

@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly masteryService: SkillMasteryService,
    private readonly dailyStatsService: DailyStatsService,
    private readonly predictionsService: PredictionsService,
    private readonly weeklyReportService: WeeklyReportService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Step 10.2: Comprehensive Dashboard Aggregator
   */
  @Get('dashboard')
  public async getDashboard(@CurrentUser('id') userId: string, @Req() req: AnalyticsRequest) {
    // Ensure baseline stats if needed
    await this.dailyStatsService.ensureBaselineStats(userId).catch(() => undefined)

    const requestedActiveId =
      getStringParam(req.headers?.['x-active-roadmap-id']) ?? getStringParam(req.query?.roadmapId)

    // Find the user's active roadmap and modules
    const activeRoadmap = requestedActiveId
      ? ((await this.prisma.roadmap.findFirst({
          where: {
            id: requestedActiveId,
            userId,
          },
          include: {
            modules: {
              include: { items: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
        })) ??
        (await this.prisma.roadmap.findFirst({
          where: { userId },
          include: {
            modules: {
              include: { items: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { updatedAt: 'desc' },
        })))
      : await this.prisma.roadmap.findFirst({
          where: { userId },
          include: {
            modules: {
              include: { items: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { updatedAt: 'desc' },
        })

    const allItems = activeRoadmap?.modules.flatMap((m) => m.items) ?? []
    const totalItems = allItems.length

    // Find completed items from progress records
    const completedRecords = await this.prisma.progressRecord.findMany({
      where: { userId, status: 'COMPLETED' },
    })
    const completedItemIds = new Set(completedRecords.map((r) => r.learningItemId))

    const completedCount = allItems.filter((item) => completedItemIds.has(item.id)).length

    // Next uncompleted lesson
    const nextUncompletedItem = allItems.find((item) => !completedItemIds.has(item.id))

    const [
      stats,
      masteries,
      velocity,
      dropOffRisk,
      optimalTime,
      weakTopics,
      weeklyReport,
      flashcardsDueCount,
    ] = await Promise.all([
      this.dailyStatsService.getStreakAndTotals(userId),
      this.masteryService.getUserMasteries(userId),
      this.predictionsService.getVelocity(userId),
      this.predictionsService.getDropOffRisk(userId),
      this.predictionsService.getOptimalStudyTime(userId),
      this.masteryService.getWeakTopics(userId, 5),
      this.weeklyReportService.getLatestReport(userId),
      this.prisma.flashcard.count({
        where: {
          userId,
          dueDate: { lte: new Date() },
        },
      }),
    ])

    const totalSkills = Math.max(totalItems, masteries.length, 0)
    const projection = await this.predictionsService.getProjectedCompletion(
      userId,
      Math.max(totalSkills, 1),
    )

    const masteredCount = masteries.filter(
      (m) => m.level === 'MASTERED' || m.level === 'PROFICIENT',
    ).length
    const roadmapCompletion =
      totalItems > 0
        ? Math.min(100, Math.round((completedCount / totalItems) * 100))
        : totalSkills > 0
          ? Math.min(100, Math.round((masteredCount / totalSkills) * 100))
          : 0

    // Map all enrolled courses to track completed vs in-progress status
    const userRoadmaps = await this.prisma.roadmap.findMany({
      where: { userId },
      include: {
        modules: {
          include: {
            items: true,
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    })

    const courses = userRoadmaps.map((r) => {
      const rItems = r.modules.flatMap((m) => m.items)
      const rCompleted = rItems.filter((i) => i.isCompleted || completedItemIds.has(i.id)).length
      const rTotal = rItems.length
      const rPercent = rTotal > 0 ? Math.round((rCompleted / rTotal) * 100) : 0
      const isCourseCompleted = rPercent === 100 || r.status === 'COMPLETED'
      return {
        id: r.id,
        title: r.title,
        domain: r.domain && r.domain.length > 0 ? r.domain : 'Engineering',
        status: isCourseCompleted ? ('COMPLETED' as const) : ('IN_PROGRESS' as const),
        progressPercent: rPercent,
        completedItems: rCompleted,
        totalItems: rTotal,
        modulesCount: r.modules.length,
        totalHours: nonZeroOrUndefined(r.totalHours) ?? nonZeroOrUndefined(r.estimatedHours) ?? 0,
        updatedAt: r.updatedAt.toISOString(),
      }
    })

    const completedCoursesCount = courses.filter((c) => c.status === 'COMPLETED').length
    const inProgressCoursesCount = courses.filter((c) => c.status === 'IN_PROGRESS').length

    return {
      today: {
        todayMinutes: stats.todayMinutes,
        todayGoalMinutes: 30,
        currentStreak: stats.currentStreak,
        longestStreak: stats.longestStreak,
        flashcardsDueCount,
        nextLesson: {
          title:
            nextUncompletedItem?.title ??
            (activeRoadmap ? `${activeRoadmap.title} Practice` : 'Create your first goal'),
          path:
            nextUncompletedItem && activeRoadmap
              ? `/learn/${activeRoadmap.id}/item/${nextUncompletedItem.id}`
              : activeRoadmap
                ? `/learn/${activeRoadmap.id}`
                : '/learn/new',
        },
      },
      progress: {
        roadmapCompletion,
        skillsMastered: masteredCount,
        totalSkills,
        totalHoursInvested: stats.totalHoursInvested,
        totalLessonsCompleted: stats.totalLessonsCompleted || completedCount,
        totalQuizzesAttempted: stats.totalQuizzesAttempted,
        totalXpEarned:
          'totalXpEarned' in stats && typeof stats.totalXpEarned === 'number'
            ? stats.totalXpEarned
            : 0,
        projectedFinishDate: projection.projectedFinishDate,
        estimatedWeeksRemaining: projection.estimatedWeeksRemaining,
        projectionBasis: projection.basis,
        completedCoursesCount,
        inProgressCoursesCount,
        totalCoursesCount: courses.length,
      },
      courses,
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
  @Get('heatmap')
  public async getHeatmap(@CurrentUser('id') userId: string, @Query('days') days?: string) {
    const dayCount = days ? parseInt(days, 10) : 365
    return this.dailyStatsService.getHeatmap(userId, isNaN(dayCount) ? 365 : dayCount)
  }

  /**
   * Step 10.1: Skills Mastery Overview
   */
  @Get('mastery')
  public async getMasteries(@CurrentUser('id') userId: string) {
    return this.masteryService.getUserMasteries(userId)
  }

  /**
   * Step 10.2: Weak Topics Ranked List
   */
  @Get('weak-topics')
  public async getWeakTopics(@CurrentUser('id') userId: string, @Query('limit') limit?: string) {
    const parsedLimit = limit ? parseInt(limit, 10) : 5
    return this.masteryService.getWeakTopics(userId, isNaN(parsedLimit) ? 5 : parsedLimit)
  }

  /**
   * Step 10.2: Retention Forecast Curve
   */
  @Get('retention-curve')
  public async getRetentionCurve(@CurrentUser('id') userId: string) {
    return this.masteryService.getRetentionCurve(userId)
  }

  /**
   * Step 10.3: Latest AI Weekly Report
   */
  @Get('weekly-report')
  public async getWeeklyReport(@CurrentUser('id') userId: string) {
    return this.weeklyReportService.getLatestReport(userId)
  }

  /**
   * Mark weekly report as read
   */
  @Post('weekly-report/:id/read')
  public async markReportRead(@CurrentUser('id') userId: string, @Param('id') reportId: string) {
    return this.weeklyReportService.markAsRead(userId, reportId)
  }

  /**
   * Record daily study time & activity
   */
  @Post('activity')
  public async recordActivity(@CurrentUser('id') userId: string, @Body() dto: RecordActivityDto) {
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
  @Post('mastery/evidence')
  public async recordMasteryEvidence(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateMasteryEvidenceDto,
  ) {
    return this.masteryService.recordEvidence(userId, dto.skillSlug, {
      contentScore: dto.contentScore,
      quizScore: dto.quizScore,
      flashcardScore: dto.flashcardScore,
      trigger: dto.trigger,
    })
  }
}
