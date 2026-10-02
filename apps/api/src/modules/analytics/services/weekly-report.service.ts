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
      .map((m) => `${m.skillName} (${m.decayDays}d untouched)`)

    const focusNextWeek = masteries
      .filter((m) => m.score > 0 && m.score < 75)
      .slice(0, 3)
      .map((m) => m.skillName)

    if (focusNextWeek.length === 0 && masteries.length > 0) {
      focusNextWeek.push(masteries[0]!.skillName)
    }

    // Generate specific, non-generic summary
    let summary = ''
    let encouragement = ''

    if (hoursInvested >= 4) {
      summary = `Dedicated study week: ${hoursInvested} hours invested across ${weekStats.length} active days. You practiced ${skillsLearned.length} skills with a ${quizAccuracy || 80}% quiz assessment accuracy.`
      encouragement =
        skillsImproved.length > 0
          ? `Strong retention shown in ${skillsImproved[0]}. Next week, tackle ${focusNextWeek[0] || 'your next milestone'} to sustain momentum.`
          : 'High focus and steady study consistency this week. Keep up this disciplined cadence.'
    } else if (hoursInvested > 0) {
      summary = `Moderate pace: ${hoursInvested} hours invested over ${weekStats.length} active sessions. Progress made on ${skillsLearned.join(', ') || 'foundation modules'}.`
      encouragement =
        skillsSlipping.length > 0
          ? `Notice that ${skillsSlipping[0]} is starting to fade. Spend 10 minutes on review cards next week.`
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

    if (existing) {
      return existing
    }

    // Auto-generate initial report if none exists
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
