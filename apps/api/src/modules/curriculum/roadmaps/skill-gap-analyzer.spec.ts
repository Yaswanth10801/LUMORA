import { describe, expect, it } from 'vitest'

import { SkillGapAnalyzerService } from './skill-gap-analyzer.service'

import type { LearnerKnowledgeModel, SkillKnowledgeSnapshot } from './learner-model.service'

function createSnapshot(
  slug: string,
  name: string,
  mastery: number,
  state: SkillKnowledgeSnapshot['state'] = 'UNKNOWN',
  overrides: Partial<SkillKnowledgeSnapshot> = {},
): SkillKnowledgeSnapshot {
  return {
    skillSlug: slug,
    skillName: name,
    domain: 'Computer Science',
    mastery,
    conceptualUnderstanding: mastery > 0 ? mastery : null,
    practicalAbility: mastery > 0 ? mastery : null,
    problemSolvingAbility: mastery > 0 ? mastery : null,
    confidence: mastery > 0 ? 0.7 : 0.0,
    state,
    understands: mastery >= 0.8 ? ['Core syntax', 'Execution model'] : [],
    strugglesWith: mastery > 0 && mastery < 0.4 ? ['Edge cases', 'Asynchronous flows'] : [],
    evidence: mastery > 0 ? [`Assessment score: ${String(Math.round(mastery * 100))}%`] : [],
    learningHistory: {
      exposureCount: mastery > 0 ? 3 : 0,
      successCount: mastery > 0 ? 2 : 0,
      failureCount: mastery > 0 && mastery < 0.4 ? 2 : 0,
      lastStudiedAt: mastery > 0 ? new Date() : null,
      quizzesAttempted: mastery > 0 ? 2 : 0,
      exercisesSolved: mastery > 0 ? 1 : 0,
    },
    ...overrides,
  }
}

function createLearnerModel(snapshots: SkillKnowledgeSnapshot[] = []): LearnerKnowledgeModel {
  const map = new Map<string, SkillKnowledgeSnapshot>()
  for (const s of snapshots) {
    map.set(s.skillSlug, s)
  }
  return {
    userId: 'user-regression-test',
    skills: map,
    globalStrengths: [],
    globalWeaknesses: [],
    globalMisconceptions: [],
  }
}

describe('SkillGapAnalyzerService — Regression Tests (FIX 1: UNKNOWN MUST NOT BECOME WEAK)', () => {
  const analyzer = new SkillGapAnalyzerService()

  it('TEST A — Completely new learner: mastery=0, state=UNKNOWN, evidenceCount=0 -> category=MISSING, isRemediation=false', () => {
    const untouchedSnapshot = createSnapshot('python-basics', 'Python Basics', 0, 'UNKNOWN', {
      evidence: [],
      learningHistory: {
        exposureCount: 0,
        successCount: 0,
        failureCount: 0,
        lastStudiedAt: null,
        quizzesAttempted: 0,
        exercisesSolved: 0,
      },
      understands: [],
      strugglesWith: [],
    })

    // 1. Direct categorization check
    const category = analyzer.categorizeGap(0, untouchedSnapshot, 0)
    expect(category).toBe('MISSING')

    // 2. Full end-to-end analyzeGaps check
    const skills = [
      { slug: 'python-basics', name: 'Python Basics', description: 'Core Python', difficulty: 1 },
    ]
    const model = createLearnerModel([untouchedSnapshot])
    const result = analyzer.analyzeGaps(skills, [], model, 4, 10)

    expect(result.missingSkills.length).toBe(1)
    expect(result.weakSkills.length).toBe(0)
    expect(result.missingSkills[0]?.category).toBe('MISSING')
    expect(result.missingSkills[0]?.isRemediation).toBe(false)
  })

  it('TEST B — Weak learner: mastery=0.25, state=DEVELOPING, evidenceCount>0, failed attempts>0 -> category=WEAK, isRemediation=true', () => {
    const weakSnapshot = createSnapshot(
      'concurrency-swift',
      'Concurrency with Swift',
      0.25,
      'DEVELOPING',
      {
        evidence: ['Quiz attempt failed: 25% score'],
        learningHistory: {
          exposureCount: 4,
          successCount: 1,
          failureCount: 3,
          lastStudiedAt: new Date(),
          quizzesAttempted: 3,
          exercisesSolved: 1,
        },
        strugglesWith: ['Race conditions', 'Actor reentrancy'],
      },
    )

    // 1. Direct categorization check
    const category = analyzer.categorizeGap(0.25, weakSnapshot, 1)
    expect(category).toBe('WEAK')

    // 2. Full end-to-end analyzeGaps check
    const skills = [
      {
        slug: 'concurrency-swift',
        name: 'Concurrency with Swift',
        description: 'Async/Await and Actors',
        difficulty: 3,
      },
    ]
    const model = createLearnerModel([weakSnapshot])
    const result = analyzer.analyzeGaps(skills, [], model, 4, 10)

    expect(result.weakSkills.length).toBe(1)
    expect(result.missingSkills.length).toBe(0)
    expect(result.weakSkills[0]?.category).toBe('WEAK')
    expect(result.weakSkills[0]?.isRemediation).toBe(true)
    expect(result.weakSkills[0]?.priority).toBe('REVISION')
  })

  it('TEST C — Developing learner: mastery=0.65, state=DEVELOPING, evidenceCount>0 -> category=DEVELOPING', () => {
    const developingSnapshot = createSnapshot(
      'vector-search',
      'Vector Search & pgvector',
      0.65,
      'DEVELOPING',
      {
        evidence: ['Quiz attempt: 65% score', 'Exercise solved: 70% accuracy'],
        learningHistory: {
          exposureCount: 5,
          successCount: 4,
          failureCount: 1,
          lastStudiedAt: new Date(),
          quizzesAttempted: 2,
          exercisesSolved: 2,
        },
      },
    )

    // 1. Direct categorization check
    const category = analyzer.categorizeGap(0.65, developingSnapshot, 2)
    expect(category).toBe('DEVELOPING')

    // 2. Full end-to-end analyzeGaps check
    const skills = [
      {
        slug: 'vector-search',
        name: 'Vector Search & pgvector',
        description: 'HNSW and cosine distance',
        difficulty: 2,
      },
    ]
    const model = createLearnerModel([developingSnapshot])
    const result = analyzer.analyzeGaps(skills, [], model, 4, 10)

    expect(result.developingSkills.length).toBe(1)
    expect(result.weakSkills.length).toBe(0)
    expect(result.missingSkills.length).toBe(0)
    expect(result.developingSkills[0]?.category).toBe('DEVELOPING')
    expect(result.developingSkills[0]?.isRemediation).toBe(false)
  })

  it('TEST D — Mastered learner: mastery>=0.80 (0.85), state=PROFICIENT, evidenceCount>0 -> category=MASTERED, isSkipped=true', () => {
    const masteredSnapshot = createSnapshot(
      'sql-indexing',
      'PostgreSQL Indexing',
      0.85,
      'PROFICIENT',
      {
        evidence: ['Quiz attempt: 90% score', 'Exercise solved: 85% accuracy'],
        learningHistory: {
          exposureCount: 6,
          successCount: 6,
          failureCount: 0,
          lastStudiedAt: new Date(),
          quizzesAttempted: 3,
          exercisesSolved: 3,
        },
        understands: ['B-Tree traversal', 'Partial indexes', 'EXPLAIN ANALYZE'],
      },
    )

    // 1. Direct categorization check
    const category = analyzer.categorizeGap(0.85, masteredSnapshot, 2)
    expect(category).toBe('MASTERED')

    // 2. Full end-to-end analyzeGaps check
    const skills = [
      {
        slug: 'sql-indexing',
        name: 'PostgreSQL Indexing',
        description: 'Query tuning & indexes',
        difficulty: 3,
      },
    ]
    const model = createLearnerModel([masteredSnapshot])
    const result = analyzer.analyzeGaps(skills, [], model, 4, 10)

    expect(result.masteredSkills.length).toBe(1)
    expect(result.masteredSkills[0]?.category).toBe('MASTERED')
    expect(result.masteredSkills[0]?.isSkipped).toBe(true)
    expect(result.skippedTopics.length).toBe(1)
    expect(result.skippedTopics[0]?.skillSlug).toBe('sql-indexing')
  })

  it('Empty learner with multiple untouched skills all become MISSING and foundational/medium', () => {
    const skills = [
      { slug: 'html', name: 'HTML Foundations', description: 'Semantics', difficulty: 1 },
      { slug: 'css', name: 'CSS Foundations', description: 'Layouts', difficulty: 1 },
      { slug: 'js', name: 'JavaScript Basics', description: 'Scripting', difficulty: 2 },
    ]
    const relationships = [
      { sourceSlug: 'html', targetSlug: 'js' },
      { sourceSlug: 'css', targetSlug: 'js' },
    ]

    // Empty model with snapshots initialized to UNKNOWN with 0 evidence
    const model = createLearnerModel([
      createSnapshot('html', 'HTML Foundations', 0, 'UNKNOWN'),
      createSnapshot('css', 'CSS Foundations', 0, 'UNKNOWN'),
      createSnapshot('js', 'JavaScript Basics', 0, 'UNKNOWN'),
    ])

    const result = analyzer.analyzeGaps(skills, relationships, model, 4, 10)

    expect(result.missingSkills.length).toBe(3)
    expect(result.weakSkills.length).toBe(0)
    expect(result.developingSkills.length).toBe(0)
    expect(result.masteredSkills.length).toBe(0)
    // HTML and CSS have no prerequisites -> FOUNDATIONAL
    const htmlItem = result.missingSkills.find((s) => s.slug === 'html')
    expect(htmlItem?.priority).toBe('FOUNDATIONAL')
    expect(htmlItem?.isRemediation).toBe(false)
  })
})
