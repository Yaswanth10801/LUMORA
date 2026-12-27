import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface HeatmapDay {
  date: string // YYYY-MM-DD
  minutes: number
  count: number
  intensity: 0 | 1 | 2 | 3 | 4
  lessonsCompleted?: number
  quizzesAttempted?: number
  flashcardsReviewed?: number
  xpEarned?: number
}

export interface UserStudyStats {
  totalHoursInvested: number
  todayMinutes: number
  currentStreak: number
  longestStreak: number
  totalLessonsCompleted: number
  totalQuizzesAttempted: number
  totalFlashcardsReviewed: number
  totalXpEarned?: number
}

@Injectable()
export class DailyStatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Helper to format a Date into YYYY-MM-DD string.
   */
  public toDateString(date: Date = new Date()): string {
    return date.toISOString().split('T')[0] ?? ''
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

    const updateData: {
      studyMinutes: { increment: number }
      xpEarned: { increment: number }
      lessonsCompleted?: { increment: number }
      quizzesAttempted?: { increment: number }
      flashcardsReviewed?: { increment: number }
    } = {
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
   * Ensures baseline study activity exists from user's actual assessed skills or progress.
   */
  public async ensureBaselineStats(userId: string): Promise<void> {
    const count = await this.prisma.dailyStat.count({ where: { userId } })
    if (count === 0) {
      const states = await this.prisma.userSkillState.findMany({
        where: { userId },
        orderBy: { lastStudiedAt: 'desc' },
      })
      if (states.length > 0) {
        for (const st of states) {
          const dStr = this.toDateString(st.lastStudiedAt ?? new Date())
          await this.prisma.dailyStat.upsert({
            where: {
              userId_date: {
                userId,
                date: dStr,
              },
            },
            create: {
              userId,
              date: dStr,
              studyMinutes: Math.max(25, st.exposureCount * 20),
              lessonsCompleted: st.successCount > 0 ? 1 : 0,
              quizzesAttempted: st.exposureCount,
              flashcardsReviewed: 0,
              xpEarned: Math.max(50, st.exposureCount * 30),
            },
            update: {},
          })
        }
      }
    }
  }

  /**
   * Step 10.2 Heatmap: GitHub-style calendar of daily study minutes for the last N days (default 365).
   */
  public async getHeatmap(userId: string, days = 365): Promise<HeatmapDay[]> {
    await this.ensureBaselineStats(userId).catch(() => undefined)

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

    const statMap = new Map<
      string,
      {
        minutes: number
        lessons: number
        quizzes: number
        flashcards: number
        xp: number
      }
    >()
    for (const stat of stats) {
      statMap.set(stat.date, {
        minutes: stat.studyMinutes,
        lessons: stat.lessonsCompleted,
        quizzes: stat.quizzesAttempted,
        flashcards: stat.flashcardsReviewed,
        xp: stat.xpEarned,
      })
    }

    const result: HeatmapDay[] = []
    const current = new Date(startDate)
    const now = new Date()

    while (current <= now) {
      const dStr = this.toDateString(current)
      const entry = statMap.get(dStr)
      const minutes = entry?.minutes ?? 0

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
        lessonsCompleted: entry?.lessons ?? 0,
        quizzesAttempted: entry?.quizzes ?? 0,
        flashcardsReviewed: entry?.flashcards ?? 0,
        xpEarned: entry?.xp ?? 0,
      })

      current.setDate(current.getDate() + 1)
    }

    return result
  }

  /**
   * Computes streak (current and longest), total study hours, and activity counters.
   */
  public async getStreakAndTotals(userId: string): Promise<UserStudyStats> {
    await this.ensureBaselineStats(userId).catch(() => undefined)

    const stats = await this.prisma.dailyStat.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
    })

    let totalMinutes = 0
    let totalLessons = 0
    let totalQuizzes = 0
    let totalFlashcards = 0
    let totalXp = 0

    const activeDates = new Set<string>()

    for (const s of stats) {
      totalMinutes += s.studyMinutes
      totalLessons += s.lessonsCompleted
      totalQuizzes += s.quizzesAttempted
      totalFlashcards += s.flashcardsReviewed
      totalXp += s.xpEarned || 0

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
      while (activeDates.has(this.toDateString(checkDate))) {
        currentStreak++
        checkDate.setDate(checkDate.getDate() - 1)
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
        const prevDateStr = sortedActiveDates[i - 1]
        const currDateStr = sortedActiveDates[i]
        if (!prevDateStr || !currDateStr) continue
        const prev = new Date(prevDateStr)
        const curr = new Date(currDateStr)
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

    const derivedXp =
      totalLessons * 50 + totalQuizzes * 75 + totalFlashcards * 25 + Math.round(totalMinutes * 1.5)
    const effectiveTotalXp = totalXp > 0 ? totalXp : derivedXp

    return {
      totalHoursInvested: Math.round((totalMinutes / 60) * 10) / 10,
      todayMinutes: todayStat ? todayStat.studyMinutes : 0,
      currentStreak,
      longestStreak,
      totalLessonsCompleted: totalLessons,
      totalQuizzesAttempted: totalQuizzes,
      totalFlashcardsReviewed: totalFlashcards,
      totalXpEarned: effectiveTotalXp,
    }
  }
}
