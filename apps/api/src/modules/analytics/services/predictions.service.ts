import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { DailyStatsService } from './daily-stats.service'

export interface VelocityResult {
  skillsPerWeek: number
  targetSkillsPerWeek: number
  trend: 'accelerating' | 'on_track' | 'lagging'
  weeksActive: number
  totalSkillsMastered: number
}

export interface ProjectionResult {
  projectedFinishDate: string | null
  estimatedWeeksRemaining: number | null
  confidenceScore: number // 0.0 to 1.0
  basis: string
}

export interface DropOffRiskResult {
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'
  riskScore: number // 0–100
  factors: string[]
  recommendedAction: string
}

export interface OptimalStudyTimeResult {
  optimalTimeWindow: string
  peakPerformanceHour: number // 0–23
  averageSessionMinutes: number
  insights: string
}

@Injectable()
export class PredictionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dailyStatsService: DailyStatsService,
  ) {}

  /**
   * Step 10.4 Velocity: computes skills mastered per week over recent active period.
   */
  public async getVelocity(userId: string): Promise<VelocityResult> {
    const masteries = await this.prisma.skillMastery.findMany({
      where: {
        userId,
        level: { in: ['PROFICIENT', 'MASTERED'] },
      },
      orderBy: { updatedAt: 'asc' },
    })

    const totalMastered = masteries.length
    const fourWeeksAgo = new Date()
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28)

    const recentMasteries = masteries.filter((m) => new Date(m.updatedAt) >= fourWeeksAgo)

    // Calculate skills per week (capped at 4 weeks or actual period)
    const skillsPerWeek =
      recentMasteries.length > 0
        ? Math.round((recentMasteries.length / 4) * 10) / 10
        : totalMastered > 0
          ? 0.5
          : 0.0

    const targetSkillsPerWeek = 2.0 // Standard roadmap expectation

    let trend: 'accelerating' | 'on_track' | 'lagging' = 'on_track'
    if (skillsPerWeek >= targetSkillsPerWeek * 1.2) trend = 'accelerating'
    else if (skillsPerWeek < targetSkillsPerWeek * 0.7) trend = 'lagging'

    return {
      skillsPerWeek,
      targetSkillsPerWeek,
      trend,
      weeksActive: Math.max(1, Math.ceil(masteries.length / (skillsPerWeek || 1))),
      totalSkillsMastered: totalMastered,
    }
  }

  /**
   * Step 10.4 Projected completion date from actual velocity, not stated intentions.
   */
  public async getProjectedCompletion(
    userId: string,
    totalRoadmapSkills = 20,
  ): Promise<ProjectionResult> {
    const velocity = await this.getVelocity(userId)
    const remainingSkills = Math.max(0, totalRoadmapSkills - velocity.totalSkillsMastered)

    if (remainingSkills === 0) {
      return {
        projectedFinishDate: new Date().toISOString(),
        estimatedWeeksRemaining: 0,
        confidenceScore: 1.0,
        basis: 'All roadmap skills mastered!',
      }
    }

    if (velocity.skillsPerWeek <= 0) {
      // Fallback projection assuming default baseline
      const defaultWeeks = Math.ceil(remainingSkills / 1.5)
      const projectedDate = new Date()
      projectedDate.setDate(projectedDate.getDate() + defaultWeeks * 7)

      return {
        projectedFinishDate: projectedDate.toISOString().split('T')[0] ?? '',
        estimatedWeeksRemaining: defaultWeeks,
        confidenceScore: 0.4,
        basis: 'Estimated from baseline pace (1.5 skills/week). Practice more to personalize.',
      }
    }

    const weeksRemaining = Math.ceil(remainingSkills / velocity.skillsPerWeek)
    const projectedDate = new Date()
    projectedDate.setDate(projectedDate.getDate() + weeksRemaining * 7)

    const confidenceScore = Math.min(0.95, 0.5 + Math.min(velocity.totalSkillsMastered, 10) * 0.045)

    return {
      projectedFinishDate: projectedDate.toISOString().split('T')[0] ?? '',
      estimatedWeeksRemaining: weeksRemaining,
      confidenceScore: Math.round(confidenceScore * 100) / 100,
      basis: `Computed from your verified pace of ${String(velocity.skillsPerWeek)} skills/week.`,
    }
  }

  /**
   * Step 10.4 Risk of dropping off:
   * Examines inactivity days, declining daily minutes, and recent quiz trends.
   */
  public async getDropOffRisk(userId: string): Promise<DropOffRiskResult> {
    const stats = await this.dailyStatsService.getStreakAndTotals(userId)
    const recentDays = await this.prisma.dailyStat.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 14,
    })

    const factors: string[] = []
    let riskScore = 15 // Base baseline

    // Inactivity check
    const todayStr = this.dailyStatsService.toDateString()
    const lastActive = recentDays.find((d) => d.studyMinutes > 0)

    if (!lastActive) {
      riskScore += 45
      factors.push('No recorded study sessions in the last 14 days.')
    } else {
      const diffDays = Math.round(
        (new Date(todayStr).getTime() - new Date(lastActive.date).getTime()) /
          (1000 * 60 * 60 * 24),
      )
      if (diffDays >= 7) {
        riskScore += 35
        factors.push(`${String(diffDays)} days elapsed since your last study session.`)
      } else if (diffDays >= 3) {
        riskScore += 15
        factors.push(`${String(diffDays)} days since last session.`)
      }
    }

    // Streak status
    if (stats.currentStreak === 0 && stats.longestStreak > 3) {
      riskScore += 20
      factors.push(`Active streak of ${String(stats.longestStreak)} days was recently broken.`)
    }

    // Quiz performance check
    const recentQuizzes = await this.prisma.quizAttempt.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })

    if (recentQuizzes.length >= 3) {
      const avgScore = recentQuizzes.reduce((acc, q) => acc + q.scorePct, 0) / recentQuizzes.length
      if (avgScore < 50) {
        riskScore += 20
        factors.push(
          `Recent quiz score accuracy has averaged below 50% (${String(Math.round(avgScore))}%).`,
        )
      }
    }

    riskScore = Math.min(100, riskScore)

    let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW'
    let recommendedAction = 'Keep up the steady momentum with today’s next scheduled lesson.'

    if (riskScore >= 60) {
      riskLevel = 'HIGH'
      recommendedAction =
        'Take a lightweight 5-minute refresher quiz or review flashcards today to reignite momentum.'
    } else if (riskScore >= 35) {
      riskLevel = 'MEDIUM'
      recommendedAction =
        'Complete a short exercise or 1 lesson today to preserve your skill retention.'
    }

    return {
      riskLevel,
      riskScore,
      factors: factors.length > 0 ? factors : ['Consistent study pattern detected.'],
      recommendedAction,
    }
  }

  /**
   * Step 10.4 Optimal study time:
   * Analyzes activity timestamps to recommend peak performance hours.
   */
  public async getOptimalStudyTime(userId: string): Promise<OptimalStudyTimeResult> {
    const [tutorSessions, quizAttempts, activeDays] = await Promise.all([
      this.prisma.tutorSession.findMany({
        where: { userId },
        select: { createdAt: true },
        take: 50,
      }),
      this.prisma.quizAttempt.findMany({
        where: { userId },
        select: { createdAt: true },
        take: 50,
      }),
      this.prisma.dailyStat.findMany({
        where: { userId, studyMinutes: { gt: 0 } },
        select: { studyMinutes: true },
      }),
    ])

    const averageSessionMinutes =
      activeDays.length > 0
        ? Math.round(activeDays.reduce((acc, d) => acc + d.studyMinutes, 0) / activeDays.length)
        : 0

    const timestamps = [
      ...tutorSessions.map((s) => s.createdAt),
      ...quizAttempts.map((q) => q.createdAt),
    ]

    if (timestamps.length === 0) {
      return {
        optimalTimeWindow: 'Not enough data yet',
        peakPerformanceHour: 0,
        averageSessionMinutes,
        insights: 'Complete a few tutor sessions or quizzes to identify your peak focus window.',
      }
    }

    const hourCounts: number[] = new Array<number>(24).fill(0)
    for (const ts of timestamps) {
      const hour = new Date(ts).getHours()
      hourCounts[hour] = (hourCounts[hour] ?? 0) + 1
    }

    let peakHour = 19
    let maxCount = 0

    for (let h = 0; h < 24; h++) {
      if ((hourCounts[h] ?? 0) > maxCount) {
        maxCount = hourCounts[h] ?? 0
        peakHour = h
      }
    }

    const startPeriod = peakHour % 12 === 0 ? 12 : peakHour % 12
    const startAmPm = peakHour >= 12 ? 'PM' : 'AM'
    const endHour = (peakHour + 2) % 24
    const endPeriod = endHour % 12 === 0 ? 12 : endHour % 12
    const endAmPm = endHour >= 12 ? 'PM' : 'AM'

    const optimalTimeWindow = `${String(startPeriod)}:00 ${startAmPm} – ${String(endPeriod)}:00 ${endAmPm}`

    return {
      optimalTimeWindow,
      peakPerformanceHour: peakHour,
      averageSessionMinutes,
      insights: `Based on ${String(timestamps.length)} recorded sessions, you study most consistently during ${optimalTimeWindow}.`,
    }
  }
}
