import { describe, expect, it } from 'vitest'

import { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'

import { PlannerAgentService } from './planner-agent.service'
import { SkillGapAnalyzerService } from './skill-gap-analyzer.service'

import type { LearnerKnowledgeModel, SkillKnowledgeSnapshot } from './learner-model.service'
import type { AiService } from '../../ai/ai.service'
import type { StructuredOutputService } from '../../ai/structured-output.service'

function createSnapshot(
  slug: string,
  name: string,
  mastery: number,
  overrides: Partial<SkillKnowledgeSnapshot> = {},
): SkillKnowledgeSnapshot {
  return {
    skillSlug: slug,
    skillName: name,
    domain: 'Programming & Software Development',
    mastery,
    conceptualUnderstanding: null,
    practicalAbility: null,
    problemSolvingAbility: null,
    confidence: 0.5,
    state:
      mastery >= 0.8
        ? 'MASTERED'
        : mastery >= 0.4
          ? 'DEVELOPING'
          : mastery > 0
            ? 'LEARNING'
            : 'UNKNOWN',
    understands: [],
    strugglesWith: [],
    evidence: mastery > 0 ? [`Completed initial assessment`] : [],
    learningHistory: {
      exposureCount: mastery > 0 ? 1 : 0,
      successCount: mastery > 0 ? 1 : 0,
      failureCount: 0,
      lastStudiedAt: mastery > 0 ? new Date() : null,
      quizzesAttempted: mastery > 0 ? 1 : 0,
      exercisesSolved: 0,
    },
    ...overrides,
  }
}

function createLearnerModel(
  snapshots: SkillKnowledgeSnapshot[] = [],
  globalMisconceptions: string[] = [],
  globalStrengths: string[] = [],
  globalWeaknesses: string[] = [],
): LearnerKnowledgeModel {
  const map = new Map<string, SkillKnowledgeSnapshot>()
  for (const s of snapshots) {
    map.set(s.skillSlug, s)
  }
  return {
    userId: 'user-multidim-test',
    skills: map,
    globalStrengths,
    globalWeaknesses,
    globalMisconceptions,
  }
}

describe('Multi-Dimensional Learner Model Personalization Tests', () => {
  const analyzer = new SkillGapAnalyzerService()
  const domainAnalyzer = new GoalDomainAnalyzerService()
  // Mock AI and structured output since we are testing deterministic planner prompt construction
  const mockAiService = {} as unknown as AiService
  const mockStructuredOutput = {} as unknown as StructuredOutputService
  const planner = new PlannerAgentService(mockAiService, mockStructuredOutput, domainAnalyzer)

  const requiredSkills = [
    {
      slug: 'python-basics',
      name: 'Python Basics',
      description: 'Syntax, variables, control flow',
      difficulty: 1,
    },
    {
      slug: 'data-structures',
      name: 'Python Data Structures',
      description: 'Lists, dicts, sets, tuples',
      difficulty: 2,
    },
  ]
  const relationships = [{ sourceSlug: 'python-basics', targetSlug: 'data-structures' }]

  it('A & B — conceptualUnderstanding and practicalAbility reach SkillGapItem', () => {
    const snapshot = createSnapshot('python-basics', 'Python Basics', 0.65, {
      conceptualUnderstanding: 0.85,
      practicalAbility: 0.45,
    })
    const model = createLearnerModel([snapshot])
    const result = analyzer.analyzeGaps(requiredSkills, relationships, model, 4, 10)

    const item = result.scheduledSkillsInDagOrder.find((s) => s.slug === 'python-basics')
    expect(item).toBeDefined()
    expect(item?.conceptualUnderstanding).toBe(0.85)
    expect(item?.practicalAbility).toBe(0.45)
  })

  it('C — strugglesWith reaches planner context and system prompt', () => {
    const snapshot = createSnapshot('python-basics', 'Python Basics', 0.35, {
      strugglesWith: ['functions and recursion', 'variable scope'],
    })
    const model = createLearnerModel([snapshot])
    const result = analyzer.analyzeGaps(requiredSkills, relationships, model, 4, 10)

    const prompt = planner.buildSystemPrompt({
      goal: 'Learn Python for software development',
      durationWeeks: 4,
      hoursPerWeek: 10,
      gapAnalysis: result,
      learnerModel: model,
    })

    expect(prompt).toContain('"strugglesWith": [')
    expect(prompt).toContain('"functions and recursion"')
    expect(prompt).toContain('"variable scope"')
  })

  it('D — globalMisconceptions reaches LLM prompt when present, and is omitted when empty', () => {
    // With misconceptions
    const modelWithMisconceptions = createLearnerModel(
      [],
      ['recursion always requires a while loop', 'integers in Python have fixed 32-bit limits'],
    )
    const result = analyzer.analyzeGaps(
      requiredSkills,
      relationships,
      modelWithMisconceptions,
      4,
      10,
    )
    const promptWith = planner.buildSystemPrompt({
      goal: 'Learn Python for software development',
      durationWeeks: 4,
      hoursPerWeek: 10,
      gapAnalysis: result,
      learnerModel: modelWithMisconceptions,
    })

    expect(promptWith).toContain('Known Misconceptions:')
    expect(promptWith).toContain('- recursion always requires a while loop')
    expect(promptWith).toContain('- integers in Python have fixed 32-bit limits')

    // Without misconceptions
    const modelWithout = createLearnerModel([])
    const promptWithout = planner.buildSystemPrompt({
      goal: 'Learn Python for software development',
      durationWeeks: 4,
      hoursPerWeek: 10,
      gapAnalysis: result,
      learnerModel: modelWithout,
    })

    expect(promptWithout).not.toContain('Known Misconceptions:')
  })

  it('E — decay warning appears only when decayDays >= 14, and is omitted when < 14', () => {
    // Stale skill: decayDays = 21
    const staleSnapshot = createSnapshot('python-basics', 'Python Basics', 0.5, {
      decayDays: 21,
    })
    const staleModel = createLearnerModel([staleSnapshot])
    const staleResult = analyzer.analyzeGaps(requiredSkills, relationships, staleModel, 4, 10)
    const stalePrompt = planner.buildSystemPrompt({
      goal: 'Learn Python for software development',
      durationWeeks: 4,
      hoursPerWeek: 10,
      gapAnalysis: staleResult,
      learnerModel: staleModel,
    })

    expect(stalePrompt).toContain('Retention warning: skill has not been practiced for 21 days.')

    // Fresh skill: decayDays = 5
    const freshSnapshot = createSnapshot('python-basics', 'Python Basics', 0.5, {
      decayDays: 5,
    })
    const freshModel = createLearnerModel([freshSnapshot])
    const freshResult = analyzer.analyzeGaps(requiredSkills, relationships, freshModel, 4, 10)
    const freshPrompt = planner.buildSystemPrompt({
      goal: 'Learn Python for software development',
      durationWeeks: 4,
      hoursPerWeek: 10,
      gapAnalysis: freshResult,
      learnerModel: freshModel,
    })

    expect(freshPrompt).not.toContain('Retention warning')
  })

  it('F — null dimensions and empty arrays are omitted safely without cluttering prompt', () => {
    // Untouched skill with null conceptual and null practical, empty understands/struggles
    const untouched = createSnapshot('python-basics', 'Python Basics', 0, {
      conceptualUnderstanding: null,
      practicalAbility: null,
      understands: [],
      strugglesWith: [],
      decayDays: undefined,
    })
    const model = createLearnerModel([untouched])
    const result = analyzer.analyzeGaps(requiredSkills, relationships, model, 4, 10)

    const prompt = planner.buildSystemPrompt({
      goal: 'Learn Python for software development',
      durationWeeks: 4,
      hoursPerWeek: 10,
      gapAnalysis: result,
      learnerModel: model,
    })

    expect(prompt).not.toContain('"conceptualUnderstandingPct"')
    expect(prompt).not.toContain('"practicalAbilityPct"')
    expect(prompt).not.toContain('"understands"')
    expect(prompt).not.toContain('"strugglesWith"')
    expect(prompt).not.toContain('Retention warning')
  })

  it('G — existing MASTERED/DEVELOPING/WEAK/MISSING categorization behavior remains completely unchanged', () => {
    const sMastered = createSnapshot('s-mast', 'Mastered', 0.85)
    const sDev = createSnapshot('s-dev', 'Developing', 0.6)
    const sWeak = createSnapshot('s-weak', 'Weak', 0.25, {
      evidence: ['Failed quiz'],
      learningHistory: {
        exposureCount: 2,
        successCount: 0,
        failureCount: 2,
        lastStudiedAt: new Date(),
        quizzesAttempted: 1,
        exercisesSolved: 0,
      },
    })
    const sMissing = createSnapshot('s-miss', 'Missing', 0, {
      evidence: [],
      learningHistory: {
        exposureCount: 0,
        successCount: 0,
        failureCount: 0,
        lastStudiedAt: null,
        quizzesAttempted: 0,
        exercisesSolved: 0,
      },
      state: 'UNKNOWN',
    })

    expect(analyzer.categorizeGap(sMastered.mastery, sMastered, 1)).toBe('MASTERED')
    expect(analyzer.categorizeGap(sDev.mastery, sDev, 1)).toBe('DEVELOPING')
    expect(analyzer.categorizeGap(sWeak.mastery, sWeak, 1)).toBe('WEAK')
    expect(analyzer.categorizeGap(sMissing.mastery, sMissing, 0)).toBe('MISSING')
  })

  describe('Section 8 — Three Learner Scenarios for "Learn Python for software development"', () => {
    const pythonSkills = [
      {
        slug: 'python-basics',
        name: 'Python Basics',
        description: 'Variables, loops, syntax',
        difficulty: 1,
      },
      {
        slug: 'oop-python',
        name: 'Object-Oriented Python',
        description: 'Classes and inheritance',
        difficulty: 2,
      },
    ]
    const pythonRels = [{ sourceSlug: 'python-basics', targetSlug: 'oop-python' }]

    it('Scenario Comparison: Learner A, Learner B, Learner C receive distinct planner inputs', () => {
      // LEARNER A: High conceptual, low practical
      const learnerASnapshot = createSnapshot('python-basics', 'Python Basics', 0.9, {
        conceptualUnderstanding: 0.9,
        practicalAbility: 0.4,
        understands: ['Syntax mechanics', 'Execution models'],
      })
      const modelA = createLearnerModel([learnerASnapshot])
      const gapsA = analyzer.analyzeGaps(pythonSkills, pythonRels, modelA, 8, 10)
      const promptA = planner.buildSystemPrompt({
        goal: 'Learn Python for software development',
        durationWeeks: 8,
        hoursPerWeek: 10,
        gapAnalysis: gapsA,
        learnerModel: modelA,
      })

      // LEARNER B: Low conceptual, high practical
      const learnerBSnapshot = createSnapshot('python-basics', 'Python Basics', 0.6, {
        conceptualUnderstanding: 0.4,
        practicalAbility: 0.8,
        understands: ['Hands-on scripting'],
      })
      const modelB = createLearnerModel([learnerBSnapshot])
      const gapsB = analyzer.analyzeGaps(pythonSkills, pythonRels, modelB, 8, 10)
      const promptB = planner.buildSystemPrompt({
        goal: 'Learn Python for software development',
        durationWeeks: 8,
        hoursPerWeek: 10,
        gapAnalysis: gapsB,
        learnerModel: modelB,
      })

      // LEARNER C: Low mastery, weak with specific struggles & misconception
      const learnerCSnapshot = createSnapshot('python-basics', 'Python Basics', 0.35, {
        conceptualUnderstanding: 0.3,
        practicalAbility: 0.25,
        strugglesWith: ['functions and recursion'],
        evidence: ['Diagnostic quiz: 35% on recursion'],
        learningHistory: {
          exposureCount: 2,
          successCount: 0,
          failureCount: 2,
          lastStudiedAt: new Date(),
          quizzesAttempted: 1,
          exercisesSolved: 0,
        },
      })
      const modelC = createLearnerModel([learnerCSnapshot], ['recursion always requires a loop'])
      const gapsC = analyzer.analyzeGaps(pythonSkills, pythonRels, modelC, 8, 10)
      const promptC = planner.buildSystemPrompt({
        goal: 'Learn Python for software development',
        durationWeeks: 8,
        hoursPerWeek: 10,
        gapAnalysis: gapsC,
        learnerModel: modelC,
      })

      // Learner A has mastery 0.90 (>= 0.80) -> python-basics is MASTERED and SKIPPED!
      expect(gapsA.masteredSkills.map((s) => s.slug)).toContain('python-basics')
      expect(gapsA.skippedTopics.map((st) => st.skillSlug)).toContain('python-basics')
      expect(promptA).toContain('"masteryPct": 90')
      expect(promptA).not.toContain('Known Misconceptions:')

      // Learner B has mastery 0.60 -> python-basics is DEVELOPING, active, with practicalAbilityPct: 80
      expect(gapsB.developingSkills.map((s) => s.slug)).toContain('python-basics')
      expect(promptB).toContain('"masteryPct": 60')
      expect(promptB).toContain('"conceptualUnderstandingPct": 40')
      expect(promptB).toContain('"practicalAbilityPct": 80')
      expect(promptB).not.toContain('Known Misconceptions:')

      // Learner C has mastery 0.35 with evidence -> python-basics is WEAK (Remediation)
      expect(gapsC.weakSkills.map((s) => s.slug)).toContain('python-basics')
      expect(gapsC.weakSkills[0]?.isRemediation).toBe(true)
      expect(promptC).toContain('"masteryPct": 35')
      expect(promptC).toContain('"conceptualUnderstandingPct": 30')
      expect(promptC).toContain('"practicalAbilityPct": 25')
      expect(promptC).toContain('"functions and recursion"')
      expect(promptC).toContain('Known Misconceptions:\n- recursion always requires a loop')

      // Assert all three prompts are distinctly different
      expect(promptA).not.toEqual(promptB)
      expect(promptB).not.toEqual(promptC)
      expect(promptA).not.toEqual(promptC)
    })
  })
})
