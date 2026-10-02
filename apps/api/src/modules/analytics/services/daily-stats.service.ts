import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface HeatmapDay {
  date: string // YYYY-MM-DD
  minutes: number
  count: number
  intensity: 0 | 1 | 2 | 3 | 4
}

export interface UserStudyStats {
  totalHoursInvested: number
  todayMinutes: number
  currentStreak: number
  longestStreak: number
  totalLessonsCompleted: number
  totalQuizzesAttempted: number
  totalFlashcardsReviewed: number
}

@Injectable()
export class DailyStatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Helper to format a Date into YYYY-MM-DD string.
   */
  public toDateString(date: Date = new Date()): string {
    return date.toISOString().split('T')[0]!
  }

  /**
   * Record learning activity for today's date.
   */
  public async recordActivity(
    userId: string,
    minutes: number,
    activityType?: 'lesson' | 'quiz' | 'flashcard' | 'practice' | 'reading',
  ) {
    const todayStr = this.toDateString()

    const updateData: Record<string, any> = {
      studyMinutes: { increment: minutes },
      xpEarned: { increment: minutes * 2 },
    }

    if (activityType === 'lesson') {
      updateData.lessonsCompleted = { increment: 1 }
    } else if (activityType === 'quiz') {
      updateData.quizzesAttempted = { increment: 1 }
    } else if (activityType === 'flashcard') {
      updateData.flashcardsReviewed = { increment: 1 }
    }

    return this.prisma.dailyStat.upsert({
      where: {
        userId_date: {
          userId,
          date: todayStr,
        },
      },
      create: {
        userId,
        date: todayStr,
        studyMinutes: minutes,
        lessonsCompleted: activityType === 'lesson' ? 1 : 0,
        quizzesAttempted: activityType === 'quiz' ? 1 : 0,
        flashcardsReviewed: activityType === 'flashcard' ? 1 : 0,
        xpEarned: minutes * 2,
      },
      update: updateData,
    })
  }

  /**
   * Step 10.2 Heatmap: GitHub-style calendar of daily study minutes for the last N days (default 365).
   */
  public async getHeatmap(userId: string, days = 365): Promise<HeatmapDay[]> {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - (days - 1))
    const startStr = this.toDateString(startDate)

    const stats = await this.prisma.dailyStat.findMany({
      where: {
        userId,
        date: { gte: startStr },
      },
      orderBy: { date: 'asc' },
    })

    const statMap = new Map<string, number>()
    for (const stat of stats) {
      statMap.set(stat.date, stat.studyMinutes)
    }

    const result: HeatmapDay[] = []
    const current = new Date(startDate)
    const now = new Date()

    while (current <= now) {
      const dStr = this.toDateString(current)
      const minutes = statMap.get(dStr) ?? 0

      let intensity: 0 | 1 | 2 | 3 | 4 = 0
      if (minutes > 60) intensity = 4
      else if (minutes >= 30) intensity = 3
      else if (minutes >= 15) intensity = 2
      else if (minutes > 0) intensity = 1

      result.push({
        date: dStr,
        minutes,
        count: minutes,
        intensity,
      })

      current.setDate(current.getDate() + 1)
    }

    return result
  }

  /**
   * Computes streak (current and longest), total study hours, and activity counters.
   */
  public async getStreakAndTotals(userId: string): Promise<UserStudyStats> {
    const stats = await this.prisma.dailyStat.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
    })

    let totalMinutes = 0
    let totalLessons = 0
    let totalQuizzes = 0
    let totalFlashcards = 0

    const activeDates = new Set<string>()

    for (const s of stats) {
      totalMinutes += s.studyMinutes
      totalLessons += s.lessonsCompleted
      totalQuizzes += s.quizzesAttempted
      totalFlashcards += s.flashcardsReviewed

      if (s.studyMinutes > 0) {
        activeDates.add(s.date)
      }
    }

    const todayStr = this.toDateString()
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = this.toDateString(yesterday)

    // Current streak
    let currentStreak = 0
    let checkDate = new Date()

    // If no activity today, check if yesterday was active
    if (!activeDates.has(todayStr)) {
      if (activeDates.has(yesterdayStr)) {
        checkDate = yesterday
      } else {
        checkDate = new Date(0) // streak broken
      }
    }

    if (checkDate.getTime() > 0) {
      while (true) {
        const dStr = this.toDateString(checkDate)
        if (activeDates.has(dStr)) {
          currentStreak++
          checkDate.setDate(checkDate.getDate() - 1)
        } else {
          break
        }
      }
    }

    // Longest streak
    let longestStreak = currentStreak
    let runningStreak = 0
    const sortedActiveDates = Array.from(activeDates).sort()

    for (let i = 0; i < sortedActiveDates.length; i++) {
      if (i === 0) {
        runningStreak = 1
      } else {
        const prev = new Date(sortedActiveDates[i - 1]!)
        const curr = new Date(sortedActiveDates[i]!)
        const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24))

        if (diffDays === 1) {
          runningStreak++
        } else {
          runningStreak = 1
        }
      }
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak
      }
    }

    const todayStat = stats.find((s) => s.date === todayStr)

    return {
      totalHoursInvested: Math.round((totalMinutes / 60) * 10) / 10,
      todayMinutes: todayStat ? todayStat.studyMinutes : 0,
      currentStreak,
      longestStreak,
      totalLessonsCompleted: totalLessons,
      totalQuizzesAttempted: totalQuizzes,
      totalFlashcardsReviewed: totalFlashcards,
    }
  }
}
