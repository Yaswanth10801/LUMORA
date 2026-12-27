import { describe, expect, it } from 'vitest'

import { AiSkillGeneratorService } from '../skills/ai-skill-generator.service'
import { DagValidatorService } from '../skills/dag-validator.service'
import { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'

import { PlannerAgentService, type PlannerOutput } from './planner-agent.service'
import { RoadmapValidatorService } from './roadmap-validator.service'
import { SkillGapAnalyzerService } from './skill-gap-analyzer.service'

import type { LearnerKnowledgeModel, SkillKnowledgeSnapshot } from './learner-model.service'
import type { AuthenticatedUser } from '../../../common/authenticated-request'
import type { AiService } from '../../ai/ai.service'
import type { StructuredOutputService } from '../../ai/structured-output.service'
import type { SkillGraphService } from '../skills/skill-graph.service'

function makeSnapshot(
  slug: string,
  name: string,
  mastery: number,
  state: SkillKnowledgeSnapshot['state'] = 'DEVELOPING',
  overrides: Partial<SkillKnowledgeSnapshot> = {},
): SkillKnowledgeSnapshot {
  return {
    skillSlug: slug,
    skillName: name,
    domain: 'Computer Science',
    mastery,
    conceptualUnderstanding: mastery,
    practicalAbility: mastery,
    problemSolvingAbility: mastery,
    confidence: 0.8,
    state,
    understands: mastery >= 0.8 ? ['Core syntax', 'Execution model'] : [],
    strugglesWith: mastery < 0.4 ? ['Edge cases', 'Complex problem solving'] : [],
    evidence: [`Quiz score: ${String(Math.round(mastery * 100))}%`],
    learningHistory: {
      exposureCount: 5,
      successCount: 4,
      failureCount: 1,
      lastStudiedAt: new Date(),
      quizzesAttempted: 2,
      exercisesSolved: 3,
    },
    ...overrides,
  }
}

function makeModel(snapshots: SkillKnowledgeSnapshot[] = []): LearnerKnowledgeModel {
  const map = new Map<string, SkillKnowledgeSnapshot>()
  for (const s of snapshots) {
    map.set(s.skillSlug, s)
  }
  return {
    userId: 'test-user',
    skills: map,
    globalStrengths: [],
    globalWeaknesses: [],
    globalMisconceptions: [],
  }
}

describe('Dynamic Granularity & Skill Decomposition', () => {
  const domainAnalyzer = new GoalDomainAnalyzerService()
  const dagValidator = new DagValidatorService()
  const aiSkillGen = new AiSkillGeneratorService(
    {} as unknown as AiService,
    dagValidator,
    {} as unknown as SkillGraphService,
    domainAnalyzer,
  )
  const analyzer = new SkillGapAnalyzerService()
  const mockUser = {} as unknown as AuthenticatedUser

  it('A. Small goal produces appropriate compact granularity (~3-5 modules)', async () => {
    const res = await aiSkillGen.generateGraph(mockUser, {
      goal: 'Git Basics',
      durationWeeks: 4,
      hoursPerWeek: 5, // 20h budget
      targetOutcome: 'BEGINNER',
    })

    const model = makeModel()
    const gap = analyzer.analyzeGaps(res.skills, res.relationships, model, 4, 5)

    expect(gap.totalHoursBudget).toBe(20)
    expect(gap.targetModuleCount).toBeGreaterThanOrEqual(3)
    expect(gap.targetModuleCount).toBeLessThanOrEqual(6)
  })

  it('B. Medium goal produces medium granularity (~6-10 modules)', async () => {
    const res = await aiSkillGen.generateGraph(mockUser, {
      goal: 'Full-Stack Web Development',
      durationWeeks: 8,
      hoursPerWeek: 8, // 64h budget
      targetOutcome: 'INTERMEDIATE',
    })

    const model = makeModel()
    const gap = analyzer.analyzeGaps(res.skills, res.relationships, model, 8, 8)

    expect(gap.totalHoursBudget).toBe(64)
    expect(gap.targetModuleCount).toBeGreaterThanOrEqual(6)
    expect(gap.targetModuleCount).toBeLessThanOrEqual(10)
  })

  it('C. Large 12-week / 120-hour goal produces rich granular curriculum (10-14 modules)', async () => {
    const res = await aiSkillGen.generateGraph(mockUser, {
      goal: 'Neural Networks / Deep Learning',
      durationWeeks: 12,
      hoursPerWeek: 10, // 120h budget
      targetOutcome: 'JOB_READY',
    })

    expect(res.skills.length).toBeGreaterThanOrEqual(11)

    const model = makeModel()
    const gap = analyzer.analyzeGaps(res.skills, res.relationships, model, 12, 10)

    expect(gap.totalHoursBudget).toBe(120)
    expect(gap.targetModuleCount).toBeGreaterThanOrEqual(10)
    expect(gap.targetModuleCount).toBeLessThanOrEqual(14)
    expect(gap.scheduledSkillsInDagOrder.length).toBeGreaterThanOrEqual(11)

    // Verify subskills exist for all skills
    for (const skill of gap.scheduledSkillsInDagOrder) {
      expect(skill.subskills).toBeDefined()
      expect(skill.subskills.length).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('Learner Knowledge Model & Personalization Differencing', () => {
  const analyzer = new SkillGapAnalyzerService()
  const mockAiService = {} as unknown as AiService
  const mockStructuredOutput = {} as unknown as StructuredOutputService
  const domainAnalyzer = new GoalDomainAnalyzerService()
  const plannerAgent = new PlannerAgentService(mockAiService, mockStructuredOutput, domainAnalyzer)

  const neuralNetworkSkills = [
    {
      slug: 'python-foundations',
      name: 'Python Foundations',
      description: 'Syntax',
      difficulty: 1,
    },
    {
      slug: 'linear-algebra-calc',
      name: 'Math Foundations',
      description: 'Calculus & linear algebra',
      difficulty: 2,
    },
    {
      slug: 'perceptron-forward-prop',
      name: 'Perceptrons & Forward Prop',
      description: 'Activations',
      difficulty: 2,
    },
    {
      slug: 'backpropagation-loss',
      name: 'Loss & Backpropagation',
      description: 'Gradients & chain rule',
      difficulty: 3,
    },
  ]
  const nnRelationships = [
    { sourceSlug: 'python-foundations', targetSlug: 'perceptron-forward-prop' },
    { sourceSlug: 'linear-algebra-calc', targetSlug: 'perceptron-forward-prop' },
    { sourceSlug: 'perceptron-forward-prop', targetSlug: 'backpropagation-loss' },
  ]

  it('D & E & F & G. Different learners receive fundamentally distinct roadmaps', () => {
    // Learner A: Mastered Python (90%), Weak Math (30%), No NN
    const modelA = makeModel([
      makeSnapshot('python-foundations', 'Python Foundations', 0.9, 'MASTERED'),
      makeSnapshot('linear-algebra-calc', 'Math Foundations', 0.3, 'DEVELOPING'),
    ])

    // Learner B: Weak Python (30%), Mastered Math (85%), Moderate NN (40%)
    const modelB = makeModel([
      makeSnapshot('python-foundations', 'Python Foundations', 0.3, 'DEVELOPING'),
      makeSnapshot('linear-algebra-calc', 'Math Foundations', 0.85, 'MASTERED'),
      makeSnapshot('perceptron-forward-prop', 'Perceptrons & Forward Prop', 0.4, 'DEVELOPING'),
    ])

    const gapA = analyzer.analyzeGaps(neuralNetworkSkills, nnRelationships, modelA, 12, 10)
    const gapB = analyzer.analyzeGaps(neuralNetworkSkills, nnRelationships, modelB, 12, 10)

    // Learner A has Python mastered -> skipped with saved hours
    expect(gapA.skippedTopics.some((st) => st.skillSlug === 'python-foundations')).toBe(true)
    expect(
      gapA.skippedTopics.find((st) => st.skillSlug === 'python-foundations')?.savedHours,
    ).toBeGreaterThan(0)
    expect(gapA.scheduledSkillsInDagOrder.some((s) => s.slug === 'python-foundations')).toBe(false)

    // Learner A has Math Foundations scheduled with high priority/weight
    const mathA = gapA.scheduledSkillsInDagOrder.find((s) => s.slug === 'linear-algebra-calc')
    expect(mathA).toBeDefined()
    expect(mathA?.category).toBe('WEAK')

    // Learner B has Math Foundations skipped with saved hours
    expect(gapB.skippedTopics.some((st) => st.skillSlug === 'linear-algebra-calc')).toBe(true)
    expect(gapB.scheduledSkillsInDagOrder.some((s) => s.slug === 'linear-algebra-calc')).toBe(false)

    // Learner B has Python Foundations scheduled with high priority/weight
    const pyB = gapB.scheduledSkillsInDagOrder.find((s) => s.slug === 'python-foundations')
    expect(pyB).toBeDefined()
    expect(pyB?.category).toBe('WEAK')

    // Compare generated fallback roadmaps
    const planA = plannerAgent.createDeterministicFallbackRoadmap('Deep Learning', 12, 120, gapA)
    const planB = plannerAgent.createDeterministicFallbackRoadmap('Deep Learning', 12, 120, gapB)

    const topicsA = planA.modules.flatMap((m) => m.topics.map((t) => t.skillSlug))
    const topicsB = planB.modules.flatMap((m) => m.topics.map((t) => t.skillSlug))

    expect(topicsA).not.toContain('python-foundations')
    expect(topicsA).toContain('linear-algebra-calc')

    expect(topicsB).toContain('python-foundations')
    expect(topicsB).not.toContain('linear-algebra-calc')
  })
})

describe('RoadmapValidatorService Deterministic Guardrails', () => {
  const mockAiService = {} as unknown as AiService
  const mockStructuredOutput = {} as unknown as StructuredOutputService
  const domainAnalyzer = new GoalDomainAnalyzerService()
  const plannerAgent = new PlannerAgentService(mockAiService, mockStructuredOutput, domainAnalyzer)
  const validator = new RoadmapValidatorService(plannerAgent)
  const analyzer = new SkillGapAnalyzerService()

  it('K & L. Enforces topological prerequisite order and detects/repairs ordering inversions', () => {
    const skills = [
      { slug: 'prereq-a', name: 'Prereq A', description: 'Prereq', difficulty: 1 },
      { slug: 'dependent-b', name: 'Dependent B', description: 'Dependent', difficulty: 2 },
    ]
    const relationships = [{ sourceSlug: 'prereq-a', targetSlug: 'dependent-b' }]
    const gapAnalysis = analyzer.analyzeGaps(skills, relationships, makeModel(), 8, 10)

    const invertedCandidate: PlannerOutput = {
      title: 'Inverted Plan',
      durationWeeks: 8,
      totalHours: 80,
      modules: [
        {
          title: 'Dependent Module B',
          description: 'Desc',
          reason: 'Needs prereq',
          weekStart: 1,
          weekEnd: 4,
          estimatedHours: 40,
          priority: 'HIGH',
          milestones: [],
          topics: [
            {
              title: 'Dependent B',
              skillSlug: 'dependent-b',
              estimatedHours: 40,
              reason: 'Adv',
              completionCriteria: 'Pass',
            },
          ],
        },
        {
          title: 'Prereq Module A',
          description: 'Desc',
          reason: 'Placed too late',
          weekStart: 5,
          weekEnd: 8,
          estimatedHours: 40,
          priority: 'FOUNDATIONAL',
          milestones: [],
          topics: [
            {
              title: 'Prereq A',
              skillSlug: 'prereq-a',
              estimatedHours: 40,
              reason: 'Base',
              completionCriteria: 'Pass',
            },
          ],
        },
      ],
      skippedTopics: [],
    }

    const validation = validator.validateAndRepair(invertedCandidate, gapAnalysis, 'Tech Track')

    expect(validation.isValid).toBe(false)
    expect(validation.warnings.some((w) => w.includes('Prerequisite ordering violation'))).toBe(
      true,
    )

    // Repaired order must have prereq-a before dependent-b
    const allTopics = validation.repairedRoadmap.modules.flatMap((m) =>
      m.topics.map((t) => t.skillSlug),
    )
    const aPos = allTopics.indexOf('prereq-a')
    const bPos = allTopics.indexOf('dependent-b')
    expect(aPos).toBeLessThan(bPos)
  })

  it('M. Detects and merges duplicate or near-duplicate module titles', () => {
    const skills = [
      { slug: 'skill-1', name: 'Python Basics', description: 'Desc', difficulty: 1 },
      { slug: 'skill-2', name: 'Python Fundamentals', description: 'Desc', difficulty: 1 },
    ]
    const gapAnalysis = analyzer.analyzeGaps(skills, [], makeModel(), 8, 10)

    const duplicateCandidate: PlannerOutput = {
      title: 'Duplicate Plan',
      durationWeeks: 8,
      totalHours: 80,
      modules: [
        {
          title: 'Python Basics',
          description: 'Part 1',
          reason: 'Basics',
          weekStart: 1,
          weekEnd: 4,
          estimatedHours: 40,
          priority: 'MEDIUM',
          milestones: [],
          topics: [
            {
              title: 'Variables',
              skillSlug: 'skill-1',
              estimatedHours: 40,
              reason: 'Core',
              completionCriteria: 'Pass',
            },
          ],
        },
        {
          title: 'Python Fundamentals', // Duplicate concept
          description: 'Part 2',
          reason: 'Fundamentals',
          weekStart: 5,
          weekEnd: 8,
          estimatedHours: 40,
          priority: 'MEDIUM',
          milestones: [],
          topics: [
            {
              title: 'Loops',
              skillSlug: 'skill-2',
              estimatedHours: 40,
              reason: 'Core',
              completionCriteria: 'Pass',
            },
          ],
        },
      ],
      skippedTopics: [],
    }

    const validation = validator.validateAndRepair(duplicateCandidate, gapAnalysis, 'Python')
    expect(validation.warnings.some((w) => w.includes('duplicate module'))).toBe(true)
    expect(validation.repairedRoadmap.modules.length).toBe(1)
    expect(validation.repairedRoadmap.modules[0]?.topics.length).toBe(2)
  })

  it('N. Under-granularity detection flags suspicious compression and rebuilds deeply decomposed plan', () => {
    const skills = [
      { slug: 'nn-1', name: 'Math', description: 'Desc', difficulty: 1 },
      { slug: 'nn-2', name: 'Neurons', description: 'Desc', difficulty: 2 },
      { slug: 'nn-3', name: 'Forward Prop', description: 'Desc', difficulty: 2 },
      { slug: 'nn-4', name: 'Backprop', description: 'Desc', difficulty: 3 },
      { slug: 'nn-5', name: 'Optimization', description: 'Desc', difficulty: 3 },
      { slug: 'nn-6', name: 'Deep Networks', description: 'Desc', difficulty: 3 },
      { slug: 'nn-7', name: 'Evaluation', description: 'Desc', difficulty: 3 },
      { slug: 'nn-8', name: 'PyTorch Lab', description: 'Desc', difficulty: 3 },
    ]
    // 120-hour budget with target module count ~10
    const gapAnalysis = analyzer.analyzeGaps(skills, [], makeModel(), 12, 10)

    // Candidate collapsed 120h into only 2 huge modules
    const compressedCandidate: PlannerOutput = {
      title: 'Compressed Plan',
      durationWeeks: 12,
      totalHours: 120,
      modules: [
        {
          title: 'Module 1: Foundations',
          description: 'Everything',
          reason: 'Too compressed',
          weekStart: 1,
          weekEnd: 6,
          estimatedHours: 60,
          priority: 'MEDIUM',
          milestones: [],
          topics: [
            {
              title: 'Math',
              skillSlug: 'nn-1',
              estimatedHours: 60,
              reason: 'Math',
              completionCriteria: 'Pass',
            },
          ],
        },
        {
          title: 'Module 2: Advanced',
          description: 'Everything else',
          reason: 'Too compressed',
          weekStart: 7,
          weekEnd: 12,
          estimatedHours: 60,
          priority: 'HIGH',
          milestones: [],
          topics: [
            {
              title: 'Deep Networks',
              skillSlug: 'nn-6',
              estimatedHours: 60,
              reason: 'Deep',
              completionCriteria: 'Pass',
            },
          ],
        },
      ],
      skippedTopics: [],
    }

    const validation = validator.validateAndRepair(
      compressedCandidate,
      gapAnalysis,
      'Deep Learning',
    )

    expect(validation.warnings.some((w) => w.includes('Under-granularity detected'))).toBe(true)
    // Rebuilt roadmap must have at least 8 modules
    expect(validation.repairedRoadmap.modules.length).toBeGreaterThanOrEqual(8)
  })

  it('O & P & Q. Strictly contains hour budget, paces weeks realistically, and guarantees completion criteria', () => {
    const skills = [
      { slug: 'c-1', name: 'Cloud Basics', description: 'Desc', difficulty: 1 },
      { slug: 'c-2', name: 'Kubernetes', description: 'Desc', difficulty: 3 },
    ]
    const gapAnalysis = analyzer.analyzeGaps(skills, [], makeModel(), 6, 10) // 60h budget

    const excessiveCandidate: PlannerOutput = {
      title: 'Excessive Plan',
      durationWeeks: 6,
      totalHours: 150, // Exceeds 60h budget by 2.5x!
      modules: [
        {
          title: 'Cloud Foundations',
          description: 'Desc',
          reason: '', // Empty reason
          weekStart: 9, // Invalid weekStart > durationWeeks
          weekEnd: 2, // Reversed week range!
          estimatedHours: 75,
          priority: 'MEDIUM',
          milestones: [],
          topics: [
            {
              title: 'Cloud',
              skillSlug: 'c-1',
              estimatedHours: 75,
              reason: '',
              completionCriteria: '',
            },
          ],
        },
        {
          title: 'Container Orchestration',
          description: 'Desc',
          reason: '',
          weekStart: 1,
          weekEnd: 6,
          estimatedHours: 75,
          priority: 'HIGH',
          milestones: [],
          topics: [
            {
              title: 'K8s',
              skillSlug: 'c-2',
              estimatedHours: 75,
              reason: '',
              completionCriteria: '',
            },
          ],
        },
      ],
      skippedTopics: [],
    }

    const validation = validator.validateAndRepair(excessiveCandidate, gapAnalysis, 'Cloud')

    expect(validation.repairedRoadmap.totalHours).toBeLessThanOrEqual(60)
    for (const mod of validation.repairedRoadmap.modules) {
      expect(mod.weekStart).toBeGreaterThanOrEqual(1)
      expect(mod.weekEnd).toBeLessThanOrEqual(6)
      expect(mod.weekStart).toBeLessThanOrEqual(mod.weekEnd)
      expect(mod.reason).toBeDefined()
      expect(mod.reason.length).toBeGreaterThan(15)
      expect(mod.completionCriteria).toBeDefined()
      expect(mod.completionCriteria!.length).toBeGreaterThan(10)
    }
  })
})
