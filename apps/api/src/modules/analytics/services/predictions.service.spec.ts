import { describe, expect, it, vi, beforeEach } from 'vitest'
import { PredictionsService } from './predictions.service'

describe('PredictionsService', () => {
  let service: PredictionsService
  let mockPrisma: any
  let mockDailyStats: any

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
    service = new PredictionsService(mockPrisma, mockDailyStats)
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

      const optimal = await service.getOptimalStudyTime('user-1')

      expect(optimal.peakPerformanceHour).toBeDefined()
      expect(optimal.optimalTimeWindow).toContain(':00')
    })
  })
})
