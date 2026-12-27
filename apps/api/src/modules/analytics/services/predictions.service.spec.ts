import { describe, expect, it, vi, beforeEach } from 'vitest'

import { PredictionsService } from './predictions.service'

import type { DailyStatsService } from './daily-stats.service'
import type { PrismaService } from '../../../infra/prisma/prisma.service'

describe('PredictionsService', () => {
  let service: PredictionsService
  let mockPrisma: {
    skillMastery: { findMany: ReturnType<typeof vi.fn> }
    dailyStat: { findMany: ReturnType<typeof vi.fn> }
    quizAttempt: { findMany: ReturnType<typeof vi.fn> }
    tutorSession: { findMany: ReturnType<typeof vi.fn> }
  }
  let mockDailyStats: {
    getStreakAndTotals: ReturnType<typeof vi.fn>
    toDateString: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    mockPrisma = {
      skillMastery: {
        findMany: vi.fn(),
      },
      dailyStat: {
        findMany: vi.fn(),
      },
      quizAttempt: {
        findMany: vi.fn(),
      },
      tutorSession: {
        findMany: vi.fn(),
      },
    }
    mockDailyStats = {
      getStreakAndTotals: vi.fn().mockResolvedValue({
        currentStreak: 4,
        longestStreak: 7,
      }),
      toDateString: vi.fn().mockReturnValue('2026-08-30'),
    }
    service = new PredictionsService(
      mockPrisma as unknown as PrismaService,
      mockDailyStats as unknown as DailyStatsService,
    )
  })

  describe('getVelocity & getProjectedCompletion', () => {
    it('computes velocity and realistic completion date from actual pace', async () => {
      const now = new Date()
      mockPrisma.skillMastery.findMany.mockResolvedValue([
        { id: '1', level: 'MASTERED', updatedAt: now },
        { id: '2', level: 'PROFICIENT', updatedAt: now },
        { id: '3', level: 'MASTERED', updatedAt: now },
        { id: '4', level: 'MASTERED', updatedAt: now },
      ])

      const velocity = await service.getVelocity('user-1')
      // 4 skills in the 4-week window = 1.0 skill/week
      expect(velocity.skillsPerWeek).toBe(1.0)
      expect(velocity.totalSkillsMastered).toBe(4)

      const projection = await service.getProjectedCompletion('user-1', 10)
      // 10 - 4 = 6 skills remaining at 1.0/week = 6 weeks
      expect(projection.estimatedWeeksRemaining).toBe(6)
      expect(projection.projectedFinishDate).toBeDefined()
    })
  })

  describe('getDropOffRisk', () => {
    it('flags HIGH risk if user has been inactive for more than 14 days', async () => {
      mockPrisma.dailyStat.findMany.mockResolvedValue([])
      mockPrisma.quizAttempt.findMany.mockResolvedValue([])

      const risk = await service.getDropOffRisk('user-1')

      expect(risk.riskLevel).toBe('HIGH')
      expect(risk.riskScore).toBeGreaterThanOrEqual(60)
      expect(risk.factors.length).toBeGreaterThan(0)
    })
  })

  describe('getOptimalStudyTime', () => {
    it('identifies peak performance window from historical session distribution', async () => {
      mockPrisma.tutorSession.findMany.mockResolvedValue([
        { createdAt: new Date('2026-08-20T20:15:00Z') }, // 8 PM
        { createdAt: new Date('2026-08-21T20:30:00Z') }, // 8 PM
        { createdAt: new Date('2026-08-22T20:45:00Z') }, // 8 PM
      ])
      mockPrisma.quizAttempt.findMany.mockResolvedValue([])
      mockPrisma.dailyStat.findMany.mockResolvedValue([{ studyMinutes: 30 }, { studyMinutes: 40 }])

      const optimal = await service.getOptimalStudyTime('user-1')

      expect(optimal.peakPerformanceHour).toBeDefined()
      expect(optimal.optimalTimeWindow).toContain(':00')
      expect(optimal.averageSessionMinutes).toBe(35)
    })
  })
})
