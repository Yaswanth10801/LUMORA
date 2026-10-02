import { describe, expect, it, vi, beforeEach } from 'vitest'
import { SkillMasteryService } from './skill-mastery.service'
import { SkillMasteryLevel } from '../../../generated/prisma'

describe('SkillMasteryService', () => {
  let service: SkillMasteryService
  let mockPrisma: any

  beforeEach(() => {
    mockPrisma = {
      skill: {
        findFirst: vi.fn(),
      },
      skillMastery: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
        findMany: vi.fn(),
      },
      masterySnapshot: {
        create: vi.fn(),
      },
      userSkillState: {
        upsert: vi.fn().mockResolvedValue({}),
      },
    }
    service = new SkillMasteryService(mockPrisma)
  })

  describe('computeMastery', () => {
    it('calculates 100% score for full evidence with recent practice (MASTERED)', () => {
      const now = new Date()
      const result = service.computeMastery(100, 100, 100, now, now)

      expect(result.score).toBe(100)
      expect(result.level).toBe(SkillMasteryLevel.MASTERED)
      expect(result.recencyScore).toBe(100)
      expect(result.decayDays).toBe(0)
    })

    it('calculates correct weighted score according to Step 10.1 weights (20/40/25/15)', () => {
      const now = new Date()
      // 0.20 * 80 + 0.40 * 70 + 0.25 * 60 + 0.15 * 100 = 16 + 28 + 15 + 15 = 74
      const result = service.computeMastery(80, 70, 60, now, now)

      expect(result.score).toBe(74)
      expect(result.level).toBe(SkillMasteryLevel.PROFICIENT)
    })

    it('decays recency by roughly 2% per week without practice', () => {
      const now = new Date('2026-08-30T12:00:00Z')
      const threeWeeksAgo = new Date('2026-08-09T12:00:00Z') // 21 days = 3 weeks

      const result = service.computeMastery(100, 100, 100, threeWeeksAgo, now)

      // 3 weeks * 2% = 6% decay -> recency = 94
      // 0.20*100 + 0.40*100 + 0.25*100 + 0.15*94 = 20 + 40 + 25 + 14.1 = 99.1 -> 99
      expect(result.decayDays).toBe(21)
      expect(result.recencyScore).toBe(94)
      expect(result.score).toBe(99)
    })

    it('returns NOT_STARTED when all metrics are 0 and no practice has occurred', () => {
      const result = service.computeMastery(0, 0, 0, null)
      expect(result.score).toBe(0)
      expect(result.level).toBe(SkillMasteryLevel.NOT_STARTED)
    })
  })

  describe('scoreToLevel', () => {
    it('maps boundaries accurately to proficiency tiers', () => {
      expect(service.scoreToLevel(0)).toBe(SkillMasteryLevel.NOT_STARTED)
      expect(service.scoreToLevel(25)).toBe(SkillMasteryLevel.LEARNING)
      expect(service.scoreToLevel(40)).toBe(SkillMasteryLevel.LEARNING)
      expect(service.scoreToLevel(41)).toBe(SkillMasteryLevel.FAMILIAR)
      expect(service.scoreToLevel(70)).toBe(SkillMasteryLevel.FAMILIAR)
      expect(service.scoreToLevel(71)).toBe(SkillMasteryLevel.PROFICIENT)
      expect(service.scoreToLevel(90)).toBe(SkillMasteryLevel.PROFICIENT)
      expect(service.scoreToLevel(91)).toBe(SkillMasteryLevel.MASTERED)
      expect(service.scoreToLevel(100)).toBe(SkillMasteryLevel.MASTERED)
    })
  })

  describe('recordEvidence', () => {
    it('creates mastery record and append-only snapshot on new evidence', async () => {
      mockPrisma.skill.findFirst.mockResolvedValue({
        id: 'skill-uuid-1',
        slug: 'python-loops',
        name: 'Iteration & Loops',
      })
      mockPrisma.skillMastery.findUnique.mockResolvedValue(null)
      mockPrisma.skillMastery.upsert.mockResolvedValue({
        id: 'mastery-uuid-1',
        userId: 'user-1',
        skillId: 'skill-uuid-1',
        score: 85,
        level: SkillMasteryLevel.PROFICIENT,
      })

      const res = await service.recordEvidence('user-1', 'python-loops', {
        contentScore: 100,
        quizScore: 80,
        flashcardScore: 80,
        trigger: 'quiz',
      })

      expect(mockPrisma.skill.findFirst).toHaveBeenCalled()
      expect(mockPrisma.skillMastery.upsert).toHaveBeenCalled()
      expect(mockPrisma.masterySnapshot.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          skillId: 'skill-uuid-1',
          trigger: 'quiz',
        }),
      })
      expect(res.skill.slug).toBe('python-loops')
    })
  })
})
