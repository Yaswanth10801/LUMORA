import { describe, expect, it, vi, beforeEach } from 'vitest'

import { DailyStatsService } from './daily-stats.service'

import type { PrismaService } from '../../../infra/prisma/prisma.service'

describe('DailyStatsService', () => {
  let service: DailyStatsService
  let mockPrisma: {
    dailyStat: {
      upsert: ReturnType<typeof vi.fn>
      findMany: ReturnType<typeof vi.fn>
    }
  }

  beforeEach(() => {
    mockPrisma = {
      dailyStat: {
        upsert: vi.fn(),
        findMany: vi.fn(),
      },
    }
    service = new DailyStatsService(mockPrisma as unknown as PrismaService)
  })

  describe('recordActivity', () => {
    it('upserts daily stat for today with study minutes and xp', async () => {
      mockPrisma.dailyStat.upsert.mockResolvedValue({
        id: 'stat-1',
        studyMinutes: 45,
        xpEarned: 90,
      })

      const res = await service.recordActivity('user-1', 45, 'lesson')

      expect(mockPrisma.dailyStat.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId_date: expect.objectContaining({ userId: 'user-1' }),
          }),
        }),
      )
      expect(res.studyMinutes).toBe(45)
    })
  })

  describe('getHeatmap', () => {
    it('generates an intensity-scaled calendar array for the requested number of days', async () => {
      const todayStr = service.toDateString()
      mockPrisma.dailyStat.findMany.mockResolvedValue([{ date: todayStr, studyMinutes: 45 }])

      const heatmap = await service.getHeatmap('user-1', 14)

      expect(heatmap.length).toBeGreaterThanOrEqual(14)
      const todayEntry = heatmap.find((h) => h.date === todayStr)
      expect(todayEntry).toBeDefined()
      expect(todayEntry?.minutes).toBe(45)
      expect(todayEntry?.intensity).toBe(3) // 30-60 min is intensity 3
    })
  })

  describe('getStreakAndTotals', () => {
    it('accurately calculates streaks and total study hours', async () => {
      const today = new Date()
      const d0 = service.toDateString(today)
      const yesterday = new Date(today)
      yesterday.setDate(yesterday.getDate() - 1)
      const d1 = service.toDateString(yesterday)
      const twoDaysAgo = new Date(today)
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
      const d2 = service.toDateString(twoDaysAgo)

      mockPrisma.dailyStat.findMany.mockResolvedValue([
        {
          date: d0,
          studyMinutes: 30,
          lessonsCompleted: 1,
          quizzesAttempted: 1,
          flashcardsReviewed: 5,
        },
        {
          date: d1,
          studyMinutes: 60,
          lessonsCompleted: 2,
          quizzesAttempted: 0,
          flashcardsReviewed: 10,
        },
        {
          date: d2,
          studyMinutes: 45,
          lessonsCompleted: 1,
          quizzesAttempted: 2,
          flashcardsReviewed: 0,
        },
      ])

      const stats = await service.getStreakAndTotals('user-1')

      // Total minutes: 30 + 60 + 45 = 135 minutes = 2.25 -> 2.3 hours
      expect(stats.totalHoursInvested).toBe(2.3)
      expect(stats.currentStreak).toBe(3)
      expect(stats.longestStreak).toBe(3)
      expect(stats.totalLessonsCompleted).toBe(4)
      expect(stats.totalQuizzesAttempted).toBe(3)
    })
  })
})
