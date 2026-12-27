import { describe, expect, it } from 'vitest'

import { AiSkillGeneratorService } from '../skills/ai-skill-generator.service'
import { DagValidatorService } from '../skills/dag-validator.service'
import { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'
import { resolveTopicVideo } from '../skills/topic-videos'

import { PlannerAgentService } from './planner-agent.service'
import { RoadmapValidatorService } from './roadmap-validator.service'
import { SkillGapAnalyzerService } from './skill-gap-analyzer.service'

import type { LearnerKnowledgeModel, SkillKnowledgeSnapshot } from './learner-model.service'
import type { AuthenticatedUser } from '../../../common/authenticated-request'
import type { AiService } from '../../ai/ai.service'
import type { StructuredOutputService } from '../../ai/structured-output.service'
import type { SkillGraphService } from '../skills/skill-graph.service'

function createLearnerModel(snapshots: SkillKnowledgeSnapshot[] = []): LearnerKnowledgeModel {
  const map = new Map<string, SkillKnowledgeSnapshot>()
  for (const s of snapshots) {
    map.set(s.skillSlug, s)
  }
  return {
    userId: 'domain-test-user',
    skills: map,
    globalStrengths: [],
    globalWeaknesses: [],
    globalMisconceptions: [],
  }
}

describe('Domain-Agnostic Personalized Roadmap Generation Pipeline', () => {
  const domainAnalyzer = new GoalDomainAnalyzerService()
  const dagValidator = new DagValidatorService()
  const mockAiService = {} as unknown as AiService
  const mockSkillGraph = {} as unknown as SkillGraphService
  const mockStructuredOutput = {} as unknown as StructuredOutputService
  const mockUser = {} as unknown as AuthenticatedUser
  const aiSkillGen = new AiSkillGeneratorService(
    mockAiService,
    dagValidator,
    mockSkillGraph,
    domainAnalyzer,
  )
  const gapAnalyzer = new SkillGapAnalyzerService()
  const planner = new PlannerAgentService(mockAiService, mockStructuredOutput, domainAnalyzer)
  const validator = new RoadmapValidatorService(planner)

  const TEST_GOALS = [
    { title: 'Neural Networks / Deep Learning', expectedCategory: 'AI_MACHINE_LEARNING' },
    { title: 'Learn Java', expectedCategory: 'PROGRAMMING' },
    { title: 'Learn SQL', expectedCategory: 'DATA_SQL' },
    { title: 'Master Data Structures and Algorithms', expectedCategory: 'ALGORITHMS_CS' },
    { title: 'Learn Digital Marketing', expectedCategory: 'BUSINESS_MARKETING' },
    { title: 'Learn Human Anatomy', expectedCategory: 'HEALTH_MEDICAL' },
    { title: 'Learn Photography', expectedCategory: 'CREATIVE_ARTS' },
  ]

  it('1. Correctly classifies and analyzes domain for all 7 required goals', () => {
    for (const item of TEST_GOALS) {
      const analysis = domainAnalyzer.analyzeGoal(item.title)
      expect(analysis.category).toBe(item.expectedCategory)
      expect(analysis.phases).toHaveLength(4)
      expect(analysis.domain).toBeTruthy()
      expect(analysis.phases[0]).not.toContain('undefined')
    }
  })

  it('2. Dynamically generates domain-specific DAG graphs without generic software templates', async () => {
    for (const item of TEST_GOALS) {
      const graph = await aiSkillGen.generateGraph(mockUser, {
        goal: item.title,
        hoursPerWeek: 10,
        durationWeeks: 12,
        userLevel: 'BEGINNER',
      })

      expect(graph.skills.length).toBeGreaterThanOrEqual(8)
      expect(graph.relationships.length).toBeGreaterThan(0)

      // Ensure Photography does not have programming terminology
      if (item.title === 'Learn Photography') {
        const allSkillNames = graph.skills.map((s) => s.name.toLowerCase()).join(' ')
        expect(allSkillNames).not.toContain('concurrency')
        expect(allSkillNames).not.toContain('testing-qa')
        expect(allSkillNames).not.toContain('syntax')
        expect(allSkillNames).toMatch(/exposure|camera|composition|lighting|optics|lightroom/)
      }

      // Ensure Anatomy does not have programming terminology
      if (item.title === 'Learn Human Anatomy') {
        const allSkillNames = graph.skills.map((s) => s.name.toLowerCase()).join(' ')
        expect(allSkillNames).not.toContain('concurrency')
        expect(allSkillNames).not.toContain('syntax')
        expect(allSkillNames).toMatch(/skeletal|muscular|nervous|cardiovascular|tissue|anatomical/)
      }

      // Ensure SQL has SQL terminology
      if (item.title === 'Learn SQL') {
        const allSkillNames = graph.skills.map((s) => s.name.toLowerCase()).join(' ')
        expect(allSkillNames).toMatch(/select|joins|window|cte|query|aggregat/)
      }
    }
  })

  it('3. Automatic Same-Roadmap Detection: Different goals have 0% slug overlap and distinct phases', async () => {
    const generatedRoadmaps: {
      goal: string
      category: string
      skillSlugs: Set<string>
      moduleTitles: string[]
      phases: string[]
    }[] = []

    for (const item of TEST_GOALS) {
      const graph = await aiSkillGen.generateGraph(mockUser, {
        goal: item.title,
        hoursPerWeek: 10,
        durationWeeks: 12,
        userLevel: 'INTERMEDIATE',
      })

      const learnerModel = createLearnerModel()
      const gap = gapAnalyzer.analyzeGaps(graph.skills, graph.relationships, learnerModel, 12, 10)
      const plan = await planner.planPersonalizedRoadmap(mockUser, {
        goal: item.title,
        durationWeeks: 12,
        hoursPerWeek: 10,
        gapAnalysis: gap,
        learnerModel,
      })
      const validated = validator.validateAndRepair(plan, gap, item.title)

      generatedRoadmaps.push({
        goal: item.title,
        category: item.expectedCategory,
        skillSlugs: new Set(graph.skills.map((s) => s.slug)),
        moduleTitles: validated.repairedRoadmap.modules.map((m) => m.title),
        phases: validated.repairedRoadmap.modules.map((m) => m.phase ?? ''),
      })
    }

    // Pairwise comparison across all 7 goals
    for (let i = 0; i < generatedRoadmaps.length; i++) {
      for (let j = i + 1; j < generatedRoadmaps.length; j++) {
        const rA = generatedRoadmaps[i]!
        const rB = generatedRoadmaps[j]!

        // Overlap detection
        const sharedSlugs = [...rA.skillSlugs].filter((slug) => rB.skillSlugs.has(slug))
        if (sharedSlugs.length > 0) {
          throw new Error(
            `Potential domain leakage / generic template fallback detected between "${rA.goal}" and "${rB.goal}". Shared slugs: ${sharedSlugs.join(', ')}`,
          )
        }
        expect(sharedSlugs.length).toBe(0)

        // Module titles must be distinct
        const sharedModuleTitles = rA.moduleTitles.filter((t) => rB.moduleTitles.includes(t))
        expect(sharedModuleTitles).toHaveLength(0)

        // Phases must belong to their respective domains
        const firstPhaseA = rA.phases[0] ?? ''
        const firstPhaseB = rB.phases[0] ?? ''
        expect(firstPhaseA).not.toEqual(firstPhaseB)
      }
    }
  })

  it('4. Critical Test: SQL vs Neural Networks produce completely distinct structures', async () => {
    const sqlGraph = await aiSkillGen.generateGraph(mockUser, {
      goal: 'Learn SQL for Data Analysis',
      hoursPerWeek: 10,
      durationWeeks: 12,
    })
    const nnGraph = await aiSkillGen.generateGraph(mockUser, {
      goal: 'Learn Neural Networks for Deep Learning',
      hoursPerWeek: 10,
      durationWeeks: 12,
    })

    const sqlModel = createLearnerModel()
    const nnModel = createLearnerModel()

    const sqlGap = gapAnalyzer.analyzeGaps(
      sqlGraph.skills,
      sqlGraph.relationships,
      sqlModel,
      12,
      10,
    )
    const nnGap = gapAnalyzer.analyzeGaps(nnGraph.skills, nnGraph.relationships, nnModel, 12, 10)

    const sqlPlan = await planner.planPersonalizedRoadmap(mockUser, {
      goal: 'Learn SQL for Data Analysis',
      durationWeeks: 12,
      hoursPerWeek: 10,
      gapAnalysis: sqlGap,
      learnerModel: sqlModel,
    })
    const nnPlan = await planner.planPersonalizedRoadmap(mockUser, {
      goal: 'Learn Neural Networks for Deep Learning',
      durationWeeks: 12,
      hoursPerWeek: 10,
      gapAnalysis: nnGap,
      learnerModel: nnModel,
    })

    // SQL phases must be SQL-specific
    expect(sqlPlan.modules[0]!.phase).toMatch(/Relational|Query/i)
    expect(sqlPlan.modules[0]!.phase).not.toContain('Foundations & Mental Models')

    // NN phases must be NN-specific
    expect(nnPlan.modules[0]!.phase).toMatch(/Mathematical|Neuron/i)

    // YouTube retrieval test
    const sqlVideo = resolveTopicVideo('Learn SQL for Data Analysis', 1, 'SELECT Filtering')
    const nnVideo = resolveTopicVideo('Learn Neural Networks', 1, 'Perceptron Architecture')

    expect(sqlVideo.channel).toBe('Luke Barousse')
    expect(sqlVideo.title).toMatch(/SELECT|SQL|Barousse/i)
    expect(nnVideo.title).toMatch(/Neural|3Blue1Brown|Perceptron/i)
    expect(sqlVideo.id).not.toBe(nnVideo.id)
  })

  it('5. Second Critical Test: Java vs Photography produce completely distinct phase frameworks', async () => {
    const javaPlan = await planner.planPersonalizedRoadmap(mockUser, {
      goal: 'Learn Java',
      durationWeeks: 12,
      hoursPerWeek: 10,
      gapAnalysis: {
        totalHoursBudget: 120,
        durationWeeks: 12,
        hoursPerWeek: 10,
        targetModuleCount: 6,
        masteredSkills: [],
        developingSkills: [],
        weakSkills: [],
        missingSkills: [],
        scheduledSkillsInDagOrder: [
          {
            slug: 'java-syntax',
            name: 'Java Syntax & Data Types',
            description: 'desc',
            category: 'MISSING',
            priority: 'FOUNDATIONAL',
            allocatedHours: 20,
            prerequisites: [],
            dependents: [],
            evidenceCount: 0,
            difficulty: 1,
            domain: 'Computer Science',
            isSkipped: false,
            mastery: 0,
            subskills: ['Variables', 'Types'],
          },
          {
            slug: 'java-oop',
            name: 'Java OOP Principles',
            description: 'desc',
            category: 'MISSING',
            priority: 'HIGH',
            allocatedHours: 30,
            prerequisites: ['java-syntax'],
            dependents: [],
            evidenceCount: 0,
            difficulty: 2,
            domain: 'Computer Science',
            isSkipped: false,
            mastery: 0,
            subskills: ['Classes', 'Objects'],
          },
        ],
        skippedTopics: [],
      },
      learnerModel: createLearnerModel(),
    })

    const photoPlan = await planner.planPersonalizedRoadmap(mockUser, {
      goal: 'Learn Photography',
      durationWeeks: 12,
      hoursPerWeek: 10,
      gapAnalysis: {
        totalHoursBudget: 120,
        durationWeeks: 12,
        hoursPerWeek: 10,
        targetModuleCount: 6,
        masteredSkills: [],
        developingSkills: [],
        weakSkills: [],
        missingSkills: [],
        scheduledSkillsInDagOrder: [
          {
            slug: 'photo-optics',
            name: 'Camera Optics & Sensors',
            description: 'desc',
            category: 'MISSING',
            priority: 'FOUNDATIONAL',
            allocatedHours: 20,
            prerequisites: [],
            dependents: [],
            evidenceCount: 0,
            difficulty: 1,
            domain: 'Visual Arts',
            isSkipped: false,
            mastery: 0,
            subskills: ['Sensors', 'Focal Length'],
          },
          {
            slug: 'photo-exposure',
            name: 'Exposure Triangle Mechanics',
            description: 'desc',
            category: 'MISSING',
            priority: 'HIGH',
            allocatedHours: 30,
            prerequisites: ['photo-optics'],
            dependents: [],
            evidenceCount: 0,
            difficulty: 2,
            domain: 'Visual Arts',
            isSkipped: false,
            mastery: 0,
            subskills: ['Aperture', 'Shutter'],
          },
        ],
        skippedTopics: [],
      },
      learnerModel: createLearnerModel(),
    })

    expect(javaPlan.modules[0]!.phase).toMatch(/Syntax|Language|Fundamentals/i)
    expect(photoPlan.modules[0]!.phase).toMatch(/Visual|Gear|Controls/i)

    // Neither should have the old generic "Phase 1: Foundations & Mental Models"
    expect(javaPlan.modules[0]!.phase).not.toBe('Phase 1: Foundations & Mental Models')
    expect(photoPlan.modules[0]!.phase).not.toBe('Phase 1: Foundations & Mental Models')
  })

  it('6. Unseen / novel goals dynamically synthesize domain-appropriate graphs without hardcoded title branches', async () => {
    const novelGoals = ['Learn Public Speaking', 'Learn Financial Accounting']

    for (const goal of novelGoals) {
      const graph = await aiSkillGen.generateGraph(mockUser, {
        goal,
        durationWeeks: 8,
        hoursPerWeek: 8,
      })

      expect(graph.skills.length).toBeGreaterThanOrEqual(8)
      // Must not leak software engineering mocks / CI/CD
      const allText = graph.skills
        .map((s) => `${s.name} ${s.description}`)
        .join(' ')
        .toLowerCase()
      expect(allText).not.toContain('ci/cd')
      expect(allText).not.toContain('mock dependencies')
      expect(allText).not.toContain('unit testing')
    }
  })

  it('7. Learner Personalization: Two learners with different states on the same goal receive different roadmaps', async () => {
    const graph = await aiSkillGen.generateGraph(mockUser, {
      goal: 'Learn Java',
      durationWeeks: 12,
      hoursPerWeek: 10,
    })

    // Learner 1: Complete beginner
    const beginnerModel = createLearnerModel()
    const beginnerGap = gapAnalyzer.analyzeGaps(
      graph.skills,
      graph.relationships,
      beginnerModel,
      12,
      10,
    )

    // Learner 2: Already knows syntax and control structures
    const firstSkillSlug = graph.skills[0]!.slug
    const secondSkillSlug = graph.skills[1]!.slug
    const experiencedModel = createLearnerModel([
      {
        skillSlug: firstSkillSlug,
        skillName: graph.skills[0]!.name,
        domain: 'Java Software Engineering',
        mastery: 0.95,
        conceptualUnderstanding: 0.95,
        practicalAbility: 0.95,
        problemSolvingAbility: 0.95,
        confidence: 0.9,
        state: 'MASTERED',
        understands: ['Syntax', 'Variables'],
        strugglesWith: [],
        evidence: ['Passed exam with 95%'],
        learningHistory: {
          exposureCount: 10,
          successCount: 9,
          failureCount: 1,
          lastStudiedAt: new Date(),
          quizzesAttempted: 5,
          exercisesSolved: 8,
        },
      },
      {
        skillSlug: secondSkillSlug,
        skillName: graph.skills[1]!.name,
        domain: 'Java Software Engineering',
        mastery: 0.92,
        conceptualUnderstanding: 0.92,
        practicalAbility: 0.92,
        problemSolvingAbility: 0.92,
        confidence: 0.9,
        state: 'MASTERED',
        understands: ['Control flow'],
        strugglesWith: [],
        evidence: ['Passed exam with 92%'],
        learningHistory: {
          exposureCount: 8,
          successCount: 8,
          failureCount: 0,
          lastStudiedAt: new Date(),
          quizzesAttempted: 4,
          exercisesSolved: 6,
        },
      },
    ])
    const experiencedGap = gapAnalyzer.analyzeGaps(
      graph.skills,
      graph.relationships,
      experiencedModel,
      12,
      10,
    )

    // Experienced learner skips mastered skills
    expect(beginnerGap.skippedTopics).toHaveLength(0)
    expect(experiencedGap.skippedTopics.length).toBeGreaterThanOrEqual(2)
    expect(experiencedGap.skippedTopics.map((s) => s.skillSlug)).toContain(firstSkillSlug)

    // Scheduled active skills differ
    expect(beginnerGap.scheduledSkillsInDagOrder.length).toBeGreaterThan(
      experiencedGap.scheduledSkillsInDagOrder.length,
    )
  })
})
