import { describe, it, expect, vi, beforeEach } from 'vitest'

import { DiagnosticAssessmentService } from './diagnostic-assessment.service'

import type { AuthenticatedUser } from '../../../common/authenticated-request'
import type { PrismaService } from '../../../infra/prisma/prisma.service'
import type { AiService } from '../../ai/ai.service'
import type { AiSkillGeneratorService } from '../skills/ai-skill-generator.service'
import type { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'
import type { SkillGraphService } from '../skills/skill-graph.service'

interface MockQuizRecord {
  id: string
  title: string
  resourceId: string
  questions: MockQuestionRecord[]
  [key: string]: unknown
}

interface MockQuestionRecord {
  id: string
  [key: string]: unknown
}

interface MockUpsertArgs {
  create: {
    mastery: number
    status: string
    confidence: number
    [key: string]: unknown
  }
}

describe('DiagnosticAssessmentService - Knowledge Estimation Assessment', () => {
  let service: DiagnosticAssessmentService
  let mockPrisma: {
    resource: { upsert: ReturnType<typeof vi.fn> }
    quiz: { create: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> }
    quizQuestion: { create: ReturnType<typeof vi.fn> }
    quizAttempt: { create: ReturnType<typeof vi.fn> }
    userSkillState: {
      findMany: ReturnType<typeof vi.fn>
      upsert: ReturnType<typeof vi.fn<(args: MockUpsertArgs) => Promise<MockUpsertArgs['create']>>>
    }
    skill: { findUnique: ReturnType<typeof vi.fn> }
  }
  let mockAi: { chat: ReturnType<typeof vi.fn> }
  let mockSkillGraph: {
    getPrerequisites: ReturnType<typeof vi.fn>
    updateSkillMastery: ReturnType<typeof vi.fn>
    getGoalSkillGraph: ReturnType<typeof vi.fn>
  }
  let mockDomainAnalyzer: {
    analyzeGoal: ReturnType<typeof vi.fn>
    synthesizeSkills: ReturnType<typeof vi.fn>
  }
  let mockAiSkillGen: { generateGraph: ReturnType<typeof vi.fn> }
  let createdQuiz: MockQuizRecord
  let createdQuestions: MockQuestionRecord[] = []

  const dummyUser = {
    id: 'user-diag-test-123',
    email: 'learner@example.com',
    role: 'LEARNER',
  } as unknown as AuthenticatedUser

  beforeEach(() => {
    createdQuestions = []
    createdQuiz = {
      id: 'quiz-diag-123',
      title: 'Progressive Knowledge Assessment',
      resourceId: 'res-diag-1',
      questions: [],
    }

    mockPrisma = {
      resource: {
        upsert: vi.fn().mockResolvedValue({ id: 'res-diag-1', title: 'Resource' }),
      },
      quiz: {
        create: vi.fn().mockImplementation((args: { data: Partial<MockQuizRecord> }) => {
          createdQuiz = {
            id: 'quiz-diag-123',
            title: 'Progressive Knowledge Assessment',
            resourceId: 'res-diag-1',
            ...args.data,
            questions: [],
          }
          return Promise.resolve(createdQuiz)
        }),
        findUnique: vi.fn().mockImplementation(({ where }: { where: { id: string } }) => {
          if (where.id === createdQuiz.id) {
            return Promise.resolve({ ...createdQuiz, questions: [...createdQuestions] })
          }
          return Promise.resolve(null)
        }),
      },
      quizQuestion: {
        create: vi.fn().mockImplementation((args: { data: Record<string, unknown> }) => {
          const q: MockQuestionRecord = {
            id: `q-${String(createdQuestions.length + 1)}`,
            ...args.data,
          }
          createdQuestions.push(q)
          return Promise.resolve(q)
        }),
      },
      quizAttempt: {
        create: vi.fn().mockResolvedValue({ id: 'attempt-123' }),
      },
      userSkillState: {
        findMany: vi.fn().mockResolvedValue([]),
        upsert: vi
          .fn<(args: MockUpsertArgs) => Promise<MockUpsertArgs['create']>>()
          .mockImplementation((args) => Promise.resolve(args.create)),
      },
      skill: {
        findUnique: vi.fn().mockResolvedValue({ id: 'skill-uuid-1', slug: 'java-variables' }),
      },
    }

    mockAi = {
      chat: vi
        .fn()
        .mockRejectedValue(new Error('AI offline for unit tests; using domain psychometrics')),
    }

    mockSkillGraph = {
      getPrerequisites: vi.fn().mockResolvedValue([]),
      updateSkillMastery: vi.fn().mockResolvedValue({}),
      getGoalSkillGraph: vi.fn().mockResolvedValue(null),
    }

    mockDomainAnalyzer = {
      analyzeGoal: vi.fn().mockImplementation((goal: string) => {
        let domain = 'Software Engineering'
        let category = 'PROGRAMMING'
        if (goal.toLowerCase().includes('photo')) {
          domain = 'Visual Arts'
          category = 'CREATIVE_ARTS'
        } else if (goal.toLowerCase().includes('sql') || goal.toLowerCase().includes('database')) {
          domain = 'Database Systems'
          category = 'DATA_SQL'
        } else if (goal.toLowerCase().includes('anatomy')) {
          domain = 'Medical Sciences'
          category = 'HEALTH_MEDICAL'
        }
        return {
          domain,
          category,
          subject: goal,
          phases: ['P1', 'P2', 'P3', 'P4'],
          activityTone: 'CODING',
        }
      }),
      synthesizeSkills: vi
        .fn()
        .mockImplementation((_domain: string, _category: string, _goal: string) => {
          return [
            { slug: 'var', name: 'Variables', difficulty: 1 },
            { slug: 'types', name: 'Data Types', difficulty: 1 },
            { slug: 'cond', name: 'Conditionals', difficulty: 2 },
            { slug: 'loops', name: 'Loops', difficulty: 2 },
            { slug: 'methods', name: 'Methods', difficulty: 3 },
            { slug: 'arrays', name: 'Arrays', difficulty: 3 },
            { slug: 'strings', name: 'Strings', difficulty: 3 },
            { slug: 'collections', name: 'Collections', difficulty: 3 },
            { slug: 'oop', name: 'Object-Oriented Programming', difficulty: 4 },
            { slug: 'inheritance', name: 'Inheritance', difficulty: 4 },
            { slug: 'generics', name: 'Generics', difficulty: 4 },
            { slug: 'streams', name: 'Streams & Lambdas', difficulty: 5 },
            { slug: 'threads', name: 'Multithreading', difficulty: 5 },
            { slug: 'concurrency', name: 'Concurrency Control', difficulty: 5 },
            { slug: 'jvm', name: 'JVM Internals', difficulty: 5 },
          ]
        }),
    }

    mockAiSkillGen = {
      generateGraph: vi.fn().mockImplementation((_user: unknown, { goal }: { goal: string }) => {
        const lower = goal.toLowerCase()
        if (lower.includes('sql') || lower.includes('database')) {
          return Promise.resolve({
            skills: [
              {
                slug: 'sql-select',
                name: 'SQL SELECT',
                description: 'Queries',
                difficulty: 1,
                prerequisiteSlugs: [],
              },
              {
                slug: 'sql-joins',
                name: 'SQL JOINs',
                description: 'Joins',
                difficulty: 2,
                prerequisiteSlugs: ['sql-select'],
              },
              {
                slug: 'sql-indexes',
                name: 'Indexes & B-Trees',
                description: 'Indexing',
                difficulty: 3,
                prerequisiteSlugs: ['sql-joins'],
              },
              {
                slug: 'sql-transactions',
                name: 'ACID Transactions',
                description: 'ACID',
                difficulty: 4,
                prerequisiteSlugs: ['sql-indexes'],
              },
              {
                slug: 'sql-optimization',
                name: 'Execution Plans',
                description: 'Optimization',
                difficulty: 5,
                prerequisiteSlugs: ['sql-transactions'],
              },
              {
                slug: 'sql-partitioning',
                name: 'Partitioning',
                description: 'Partitioning',
                difficulty: 5,
                prerequisiteSlugs: ['sql-optimization'],
              },
            ],
            relationships: [],
          })
        }
        if (lower.includes('photo')) {
          return Promise.resolve({
            skills: [
              {
                slug: 'photo-exposure',
                name: 'Exposure Triangle',
                description: 'Exposure',
                difficulty: 1,
                prerequisiteSlugs: [],
              },
              {
                slug: 'photo-aperture',
                name: 'Aperture & DoF',
                description: 'Aperture',
                difficulty: 2,
                prerequisiteSlugs: ['photo-exposure'],
              },
              {
                slug: 'photo-shutter',
                name: 'Shutter Speed',
                description: 'Shutter',
                difficulty: 3,
                prerequisiteSlugs: ['photo-aperture'],
              },
              {
                slug: 'photo-lighting',
                name: 'Studio Lighting',
                description: 'Lighting',
                difficulty: 4,
                prerequisiteSlugs: ['photo-shutter'],
              },
              {
                slug: 'photo-raw',
                name: 'RAW Color Grading',
                description: 'Grading',
                difficulty: 5,
                prerequisiteSlugs: ['photo-lighting'],
              },
              {
                slug: 'photo-composition',
                name: 'Composition',
                description: 'Composition',
                difficulty: 5,
                prerequisiteSlugs: ['photo-raw'],
              },
            ],
            relationships: [],
          })
        }
        return Promise.resolve({
          skills: [
            {
              slug: 'var',
              name: 'Variables',
              description: 'Variables',
              difficulty: 1,
              prerequisiteSlugs: [],
            },
            {
              slug: 'types',
              name: 'Data Types',
              description: 'Data Types',
              difficulty: 1,
              prerequisiteSlugs: [],
            },
            {
              slug: 'cond',
              name: 'Conditionals',
              description: 'Conditionals',
              difficulty: 2,
              prerequisiteSlugs: ['var'],
            },
            {
              slug: 'loops',
              name: 'Loops',
              description: 'Loops',
              difficulty: 2,
              prerequisiteSlugs: ['cond'],
            },
            {
              slug: 'methods',
              name: 'Methods',
              description: 'Methods',
              difficulty: 3,
              prerequisiteSlugs: ['loops'],
            },
            {
              slug: 'arrays',
              name: 'Arrays',
              description: 'Arrays',
              difficulty: 3,
              prerequisiteSlugs: ['loops'],
            },
            {
              slug: 'oop',
              name: 'OOP',
              description: 'OOP',
              difficulty: 4,
              prerequisiteSlugs: ['methods', 'arrays'],
            },
            {
              slug: 'generics',
              name: 'Generics',
              description: 'Generics',
              difficulty: 4,
              prerequisiteSlugs: ['oop'],
            },
            {
              slug: 'concurrency',
              name: 'Concurrency',
              description: 'Concurrency',
              difficulty: 5,
              prerequisiteSlugs: ['oop'],
            },
          ],
          relationships: [],
        })
      }),
    }

    service = new DiagnosticAssessmentService(
      mockPrisma as unknown as PrismaService,
      mockAi as unknown as AiService,
      mockSkillGraph as unknown as SkillGraphService,
      mockDomainAnalyzer as unknown as GoalDomainAnalyzerService,
      mockAiSkillGen as unknown as AiSkillGeneratorService,
    )
  })

  describe('1. Progressive Multi-Tier Question Generation', () => {
    it('generates questions organized from Foundation -> Intermediate -> Advanced', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Master Java Programming')

      expect(session).toBeDefined()
      expect(session.questions.length).toBe(6)
      expect(session.tierStructure).toEqual({
        foundationCount: 2,
        intermediateCount: 2,
        advancedCount: 2,
      })

      // Check progression order
      expect(session.questions[0]!.level).toBe('FOUNDATION')
      expect(session.questions[1]!.level).toBe('FOUNDATION')
      expect(session.questions[2]!.level).toBe('INTERMEDIATE')
      expect(session.questions[3]!.level).toBe('INTERMEDIATE')
      expect(session.questions[4]!.level).toBe('ADVANCED')
      expect(session.questions[5]!.level).toBe('ADVANCED')

      // Check difficulties follow 1-2 (Foundation), 3 (Intermediate), 4-5 (Advanced)
      expect(session.questions[0]!.difficulty).toBeLessThanOrEqual(2)
      expect(session.questions[1]!.difficulty).toBeLessThanOrEqual(2)
      expect(session.questions[2]!.difficulty).toBe(3)
      expect(session.questions[3]!.difficulty).toBe(3)
      expect(session.questions[4]!.difficulty).toBeGreaterThanOrEqual(4)
      expect(session.questions[5]!.difficulty).toBeGreaterThanOrEqual(4)
    })

    it('attaches rich metadata to every diagnostic question', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Master Java Programming')

      for (const q of session.questions) {
        expect(q.id).toBeDefined()
        expect(q.skillSlug).toBeDefined()
        expect(q.skillName).toBeDefined()
        expect(['FOUNDATION', 'INTERMEDIATE', 'ADVANCED']).toContain(q.level)
        expect(typeof q.difficulty).toBe('number')
        expect(Array.isArray(q.prerequisiteSkills)).toBe(true)
        expect(q.concept).toBeDefined()
        expect([
          'CONCEPTUAL_MCQ',
          'CODE_PREDICTION',
          'ERROR_IDENTIFICATION',
          'SCENARIO_BASED',
          'APPLICATION',
        ]).toContain(q.questionType)
        expect(q.options.length).toBeGreaterThanOrEqual(4)
        expect(q.correctOption).toBeDefined()
        expect(q.explanation).toBeDefined()
      }
    })

    it('generates domain-specific questions for diverse learning goals', async () => {
      const sqlSession = await service.generateDiagnosticForGoal(
        dummyUser,
        'Master PostgreSQL Database Design',
      )
      const photoSession = await service.generateDiagnosticForGoal(
        dummyUser,
        'Master Digital Photography and Exposure',
      )

      // SQL questions must contain SQL concepts
      const sqlSlugs = sqlSession.questions.map((q) => q.skillSlug).join(' ')
      expect(sqlSlugs).toMatch(/sql|select|join|index|transaction/i)

      // Photography questions must contain photo concepts
      const photoSlugs = photoSession.questions.map((q) => q.skillSlug).join(' ')
      expect(photoSlugs).toMatch(/exposure|aperture|shutter|lighting|composition/i)
    })
  })

  describe('2. Test Case A — Complete Beginner (0/6 or 0/3)', () => {
    it('marks tested skills as WEAK, none MASTERED, breakpoint at FOUNDATION, and preserves prerequisites', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Learn Java')

      // Learner gets 0 correct out of 6
      const answers = session.questions.map((q) => ({
        questionId: q.id,
        selectedOption: ((q.correctOption ?? 0) + 1) % 4, // Guaranteed incorrect
      }))

      const evaluation = await service.evaluateDiagnostic(
        dummyUser.id,
        session.diagnosticId,
        answers,
      )

      expect(evaluation.overallScorePct).toBe(0)
      expect(evaluation.correctCount).toBe(0)
      expect(evaluation.knowledgeBreakpoint.tier).toBe('FOUNDATION')
      expect(evaluation.knowledgeBreakpoint.rationale).toContain('Foundational primitives')

      // Verify tier breakdown
      const fTier = evaluation.tierBreakdown.find((t) => t.tier === 'FOUNDATION')
      expect(fTier?.status).toBe('WEAK')
      expect(fTier?.scorePct).toBe(0)

      // CRITICAL BUG FIX PRESERVATION: NO tested skill should be MASTERED
      const masteredSkills = evaluation.skills.filter((s) => s.state === 'MASTERED')
      expect(masteredSkills.length).toBe(0)

      // Tested skills must be WEAK
      const testedWeakSkills = evaluation.skills.filter((s) => s.assessed && s.state === 'WEAK')
      expect(testedWeakSkills.length).toBe(session.questions.length)

      // Untested skills must remain UNKNOWN / MISSING
      const unassessedSkills = evaluation.skills.filter((s) => !s.assessed)
      for (const u of unassessedSkills) {
        expect(u.state).toBe('UNKNOWN')
        expect(u.mastery).toBe(0.0)
        expect(u.confidence).toBe('LOW')
      }

      // Verify Prisma upsert recorded WEAK (0.28) and NOT 0.90
      expect(mockPrisma.userSkillState.upsert).toHaveBeenCalled()
      const calls = mockPrisma.userSkillState.upsert.mock.calls
      for (const call of calls) {
        expect(call[0].create.mastery).toBeCloseTo(0.28, 1)
        expect(call[0].create.status).toBe('DEVELOPING')
        expect(call[0].create.confidence).toBe(0.85)
      }
    })
  })

  describe('3. Test Case B — Strong Beginner (Foundation Mastered, Intermediate Weak)', () => {
    it('sets breakpoint to INTERMEDIATE and recommends intermediate starting point', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Learn Java')

      // Foundation correct (index 0, 1), Intermediate incorrect (2, 3), Advanced incorrect (4, 5)
      const answers = session.questions.map((q, idx) => ({
        questionId: q.id,
        selectedOption: idx < 2 ? (q.correctOption ?? 0) : ((q.correctOption ?? 0) + 1) % 4,
      }))

      const evaluation = await service.evaluateDiagnostic(
        dummyUser.id,
        session.diagnosticId,
        answers,
      )

      expect(evaluation.correctCount).toBe(2)
      expect(evaluation.overallScorePct).toBe(33) // 2 / 6

      // Foundation tier status
      const fTier = evaluation.tierBreakdown.find((t) => t.tier === 'FOUNDATION')
      expect(fTier?.status).toBe('MASTERED')
      expect(fTier?.scorePct).toBe(100)

      // Intermediate tier status
      const iTier = evaluation.tierBreakdown.find((t) => t.tier === 'INTERMEDIATE')
      expect(iTier?.status).toBe('WEAK')

      // Breakpoint must identify where knowledge broke down
      expect(evaluation.knowledgeBreakpoint.tier).toBe('INTERMEDIATE')
      expect(evaluation.recommendedStartingPoint.level).toBe('INTERMEDIATE')
      expect(evaluation.recommendedStartingPoint.rationale).toContain(
        'You demonstrated strong understanding of basic foundations',
      )

      // Check skill states: Foundation skills MASTERED, intermediate WEAK
      const qFoundationSlugs = [session.questions[0]!.skillSlug, session.questions[1]!.skillSlug]
      for (const slug of qFoundationSlugs) {
        const item = evaluation.skills.find((s) => s.skillSlug === slug)
        expect(item?.state).toBe('MASTERED')
        expect(item?.mastery).toBeGreaterThanOrEqual(0.9)
      }
    })
  })

  describe('4. Test Case C — Intermediate Learner (Foundation & Intermediate Mastered, Advanced Weak)', () => {
    it('sets breakpoint to ADVANCED and recommends advanced starting point without skipping gaps', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Learn Java')

      // Foundation correct (0, 1), Intermediate correct (2, 3), Advanced incorrect (4, 5)
      const answers = session.questions.map((q, idx) => ({
        questionId: q.id,
        selectedOption: idx < 4 ? (q.correctOption ?? 0) : ((q.correctOption ?? 0) + 1) % 4,
      }))

      const evaluation = await service.evaluateDiagnostic(
        dummyUser.id,
        session.diagnosticId,
        answers,
      )

      expect(evaluation.correctCount).toBe(4)
      expect(evaluation.overallScorePct).toBe(67) // 4 / 6

      // Foundation & Intermediate MASTERED
      const fTier = evaluation.tierBreakdown.find((t) => t.tier === 'FOUNDATION')
      const iTier = evaluation.tierBreakdown.find((t) => t.tier === 'INTERMEDIATE')
      const aTier = evaluation.tierBreakdown.find((t) => t.tier === 'ADVANCED')

      expect(fTier?.status).toBe('MASTERED')
      expect(iTier?.status).toBe('MASTERED')
      expect(aTier?.status).toBe('WEAK')

      expect(evaluation.knowledgeBreakpoint.tier).toBe('ADVANCED')
      expect(evaluation.recommendedStartingPoint.level).toBe('ADVANCED')
    })
  })

  describe('5. Test Case D — Advanced Learner (All 6 Correct)', () => {
    it('marks all assessed skills MASTERED while keeping untested skills UNKNOWN', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Learn Java')

      // All 6 correct
      const answers = session.questions.map((q) => ({
        questionId: q.id,
        selectedOption: q.correctOption ?? 0,
      }))

      const evaluation = await service.evaluateDiagnostic(
        dummyUser.id,
        session.diagnosticId,
        answers,
      )

      expect(evaluation.correctCount).toBe(6)
      expect(evaluation.overallScorePct).toBe(100)

      for (const tier of evaluation.tierBreakdown) {
        expect(tier.status).toBe('MASTERED')
      }

      // 6 assessed skills are MASTERED
      const assessed = evaluation.skills.filter((s) => s.assessed)
      expect(assessed.length).toBe(6)
      for (const item of assessed) {
        expect(item.state).toBe('MASTERED')
      }

      // Untested skills in the subject (15 total skills - 6 tested = 9) remain UNKNOWN
      const untested = evaluation.skills.filter((s) => !s.assessed)
      expect(untested.length).toBeGreaterThan(0)
      for (const item of untested) {
        expect(item.state).toBe('UNKNOWN')
        expect(item.mastery).toBe(0.0)
      }
    })
  })

  describe('6. Test Case G — Distinction Between Score and Coverage (No Extrapolation)', () => {
    it('calculates coverage strictly as tested / total skills, never extrapolating 100% score to 100% coverage', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Master Java Programming')

      // Learner gets 100% score on the 6 tested questions
      const answers = session.questions.map((q) => ({
        questionId: q.id,
        selectedOption: q.correctOption ?? 0,
      }))

      const evaluation = await service.evaluateDiagnostic(
        dummyUser.id,
        session.diagnosticId,
        answers,
      )

      expect(evaluation.overallScorePct).toBe(100)
      // Total skills returned by domain analyzer = 15. Unique tested skills = 6. Coverage = (6 / 15) * 100 = 40%
      expect(evaluation.skillCoveragePct).toBeLessThan(100)
      expect(evaluation.skillCoveragePct).toBe(40)
      expect(evaluation.skillCoveragePct).not.toEqual(evaluation.overallScorePct)
    })
  })

  describe('7. Multi-Dimensional Knowledge Attribution', () => {
    it('estimates conceptual, practical, and problem-solving dimensions based on question type', async () => {
      const session = await service.generateDiagnosticForGoal(dummyUser, 'Master Java Programming')

      // Answer first 3 correct, last 3 incorrect
      const answers = session.questions.map((q, idx) => ({
        questionId: q.id,
        selectedOption: idx < 3 ? (q.correctOption ?? 0) : ((q.correctOption ?? 0) + 1) % 4,
      }))

      const evaluation = await service.evaluateDiagnostic(
        dummyUser.id,
        session.diagnosticId,
        answers,
      )

      const assessedSkills = evaluation.skills.filter((s) => s.assessed)
      for (const skill of assessedSkills) {
        expect(skill.conceptualUnderstanding !== undefined).toBe(true)
        expect(skill.practicalAbility !== undefined).toBe(true)
        expect(skill.problemSolvingAbility !== undefined).toBe(true)
      }
    })
  })
})
