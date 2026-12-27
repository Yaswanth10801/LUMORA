import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { DailyStatsService } from './daily-stats.service'
import { SkillMasteryService } from './skill-mastery.service'

@Injectable()
export class WeeklyReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dailyStatsService: DailyStatsService,
    private readonly masteryService: SkillMasteryService,
  ) {}

  /**
   * Generates a concrete, personalized AI weekly report (Step 10.3)
   */
  public async generateWeeklyReport(userId: string) {
    const now = new Date()
    const weekStartDate = new Date(now)
    weekStartDate.setDate(weekStartDate.getDate() - 7)
    weekStartDate.setHours(0, 0, 0, 0)

    const startStr = this.dailyStatsService.toDateString(weekStartDate)

    // Collect daily stats for the week
    const weekStats = await this.prisma.dailyStat.findMany({
      where: {
        userId,
        date: { gte: startStr },
      },
    })

    const totalMinutes = weekStats.reduce((acc, s) => acc + s.studyMinutes, 0)
    const hoursInvested = Math.round((totalMinutes / 60) * 10) / 10

    // Collect quiz performance
    const weekQuizzes = await this.prisma.quizAttempt.findMany({
      where: {
        userId,
        createdAt: { gte: weekStartDate },
      },
    })

    let quizAccuracy = 0
    if (weekQuizzes.length > 0) {
      quizAccuracy = Math.round(
        weekQuizzes.reduce((acc, q) => acc + q.scorePct, 0) / weekQuizzes.length,
      )
    }

    // Collect skill masteries & slipping topics
    const masteries = await this.masteryService.getUserMasteries(userId)

    const skillsLearned = masteries
      .filter((m) => m.lastPracticedAt && new Date(m.lastPracticedAt) >= weekStartDate)
      .map((m) => m.skillName)

    const skillsImproved = masteries
      .filter(
        (m) => m.score >= 60 && m.lastPracticedAt && new Date(m.lastPracticedAt) >= weekStartDate,
      )
      .map((m) => m.skillName)

    const skillsSlipping = masteries
      .filter((m) => m.decayDays >= 14 && m.score > 0)
      .map((m) => `${m.skillName} (${String(m.decayDays)}d untouched)`)

    const focusNextWeek = masteries
      .filter((m) => m.score > 0 && m.score < 75)
      .slice(0, 3)
      .map((m) => m.skillName)

    const firstMastery = masteries[0]
    if (focusNextWeek.length === 0 && firstMastery) {
      focusNextWeek.push(firstMastery.skillName)
    }

    // Generate specific, non-generic summary
    let summary = ''
    let encouragement = ''

    if (hoursInvested >= 4) {
      const quizPhrase =
        weekQuizzes.length > 0 ? ` with a ${String(quizAccuracy)}% quiz assessment accuracy` : ''
      summary = `Dedicated study week: ${String(hoursInvested)} hours invested across ${String(weekStats.length)} active days. You practiced ${String(skillsLearned.length)} skills${quizPhrase}.`
      encouragement =
        skillsImproved.length > 0
          ? `Strong retention shown in ${skillsImproved[0] ?? ''}. Next week, tackle ${focusNextWeek[0] && focusNextWeek[0].length > 0 ? focusNextWeek[0] : 'your next milestone'} to sustain momentum.`
          : 'High focus and steady study consistency this week. Keep up this disciplined cadence.'
    } else if (hoursInvested > 0) {
      summary = `Moderate pace: ${String(hoursInvested)} hours invested over ${String(weekStats.length)} active sessions. Progress made on ${skillsLearned.join(', ') || 'foundation modules'}.`
      encouragement =
        skillsSlipping.length > 0
          ? `Notice that ${skillsSlipping[0] ?? ''} is starting to fade. Spend 10 minutes on review cards next week.`
          : 'Consistent steps beat sporadic cramming. Aim for three 30-minute blocks next week.'
    } else {
      summary = `Light week with zero recorded study sessions. No skills advanced between ${weekStartDate.toLocaleDateString()} and ${now.toLocaleDateString()}.`
      encouragement =
        'Life happens! A quick 5-minute quiz today is all it takes to restart your learning habit without pressure.'
    }

    const report = await this.prisma.weeklyReport.create({
      data: {
        userId,
        weekStartDate,
        weekEndDate: now,
        skillsLearned,
        skillsImproved,
        skillsSlipping,
        focusNextWeek,
        summary,
        encouragement,
        hoursInvested,
        quizAccuracy,
        isRead: false,
      },
    })

    return report
  }

  /**
   * Retrieves the latest weekly report or creates a baseline one.
   */
  public async getLatestReport(userId: string) {
    const existing = await this.prisma.weeklyReport.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    })

    const masteries = await this.masteryService.getUserMasteries(userId)
    const validSkillNames = new Set(masteries.map((m) => m.skillName.toLowerCase()))

    if (existing) {
      const hasOrphanMockSkills =
        existing.skillsLearned.some((s) => !validSkillNames.has(s.toLowerCase())) ||
        existing.focusNextWeek.some((s) => !validSkillNames.has(s.toLowerCase()))

      if (!hasOrphanMockSkills) {
        return existing
      }

      // Delete stale weekly report holding mock skills
      await this.prisma.weeklyReport.delete({ where: { id: existing.id } }).catch(() => null)
    }

    // Auto-generate fresh report based on user's actual course skills
    return this.generateWeeklyReport(userId)
  }

  /**
   * Marks a weekly report as read.
   */
  public async markAsRead(userId: string, reportId: string) {
    return this.prisma.weeklyReport.updateMany({
      where: { id: reportId, userId },
      data: { isRead: true },
    })
  }
}
