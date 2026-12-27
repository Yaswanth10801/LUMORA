import { describe, expect, it, vi, beforeEach } from 'vitest'

import { SkillMasteryLevel } from '../../../generated/prisma'

import { SkillMasteryService } from './skill-mastery.service'

import type { PrismaService } from '../../../infra/prisma/prisma.service'

describe('SkillMasteryService', () => {
  let service: SkillMasteryService
  let mockPrisma: {
    skill: { findFirst: ReturnType<typeof vi.fn> }
    skillMastery: {
      findUnique: ReturnType<typeof vi.fn>
      upsert: ReturnType<typeof vi.fn>
      findMany: ReturnType<typeof vi.fn>
    }
    masterySnapshot: { create: ReturnType<typeof vi.fn> }
    userSkillState: { upsert: ReturnType<typeof vi.fn> }
  }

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
    service = new SkillMasteryService(mockPrisma as unknown as PrismaService)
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

    it('TEST E — Slug evidence update: searches by slug without UUID casting error', async () => {
      const slugInput = 'python-basics'
      mockPrisma.skill.findFirst.mockResolvedValue({
        id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
        slug: 'python-basics',
        name: 'Python Basics',
      })
      mockPrisma.skillMastery.findUnique.mockResolvedValue(null)
      mockPrisma.skillMastery.upsert.mockResolvedValue({
        id: 'mastery-uuid-1',
        userId: 'user-1',
        skillId: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
        score: 60,
        level: SkillMasteryLevel.FAMILIAR,
      })

      const res = await service.recordEvidence('user-1', slugInput, {
        contentScore: 60,
        quizScore: 60,
      })

      // Verifies findFirst queries by { slug } and NOT by { id }, preventing Postgres UUID cast errors
      expect(mockPrisma.skill.findFirst).toHaveBeenCalledWith({
        where: { slug: 'python-basics' },
      })
      expect(res.skill.slug).toBe('python-basics')
      expect(res.skill.id).toBe('9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d')
    })

    it('TEST F — UUID evidence update: searches by id when input is a valid UUID', async () => {
      const uuidInput = '123e4567-e89b-12d3-a456-426614174000'
      mockPrisma.skill.findFirst.mockResolvedValue({
        id: uuidInput,
        slug: 'distributed-systems',
        name: 'Distributed Systems',
      })
      mockPrisma.skillMastery.findUnique.mockResolvedValue(null)
      mockPrisma.skillMastery.upsert.mockResolvedValue({
        id: 'mastery-uuid-2',
        userId: 'user-1',
        skillId: uuidInput,
        score: 95,
        level: SkillMasteryLevel.MASTERED,
      })

      const res = await service.recordEvidence('user-1', uuidInput, {
        contentScore: 100,
        quizScore: 90,
      })

      // Verifies findFirst queries by { id } when input is a valid UUID
      expect(mockPrisma.skill.findFirst).toHaveBeenCalledWith({
        where: { id: uuidInput },
      })
      expect(res.skill.id).toBe(uuidInput)
      expect(res.skill.slug).toBe('distributed-systems')
    })
  })
})
