import { Injectable } from '@nestjs/common'

import { GoalDomainAnalyzerService } from '../../curriculum/skills/goal-domain-analyzer.service'

import type {
  InstructionalContentType,
  LearnerProficiencyLevel,
  RetrievalSpecification,
} from './retrieval-specification.types'

export interface BuildSpecInput {
  goal: string
  currentSkillName?: string
  currentSkillSlug?: string
  currentSkillDescription?: string
  learningObjective?: string
  moduleIndex?: number
  totalModules?: number
  moduleTitle?: string
  phaseName?: string
  learnerLevel?: LearnerProficiencyLevel
  weakSkills?: string[]
  prerequisiteSkills?: string[]
  contentTypePreference?: InstructionalContentType
  language?: string
  targetDurationMinutes?: number
  practicalEmphasis?: boolean
  conceptualDepth?: boolean
  projectBased?: boolean
}

@Injectable()
export class GoalRetrievalSpecBuilderService {
  constructor(private readonly domainAnalyzer: GoalDomainAnalyzerService) {}

  /**
   * Constructs a fully qualified, domain-agnostic RetrievalSpecification
   * from an arbitrary learning goal and learner context.
   *
   * STRICT INVARIANT: ZERO hardcoded domain branches (no if Java, if SQL, if Guitar, etc.)
   */
  buildSpecification(input: BuildSpecInput): RetrievalSpecification {
    const rawGoal = input.goal.trim()
    const cleanGoal = rawGoal
      .replace(/^(?:i want to|i'd like to|help me|how to|learn|master|study)\s+/i, '')
      .trim()

    // 1. Dynamic Domain & Subject Extraction via Domain Analyzer & NLP Tokens
    const domainAnalysis = this.domainAnalyzer.analyzeGoal(rawGoal)
    const domain = domainAnalysis.domain || this.inferGeneralDomain(cleanGoal)
    const subject = domainAnalysis.subject || cleanGoal

    // 2. Infer Learner Proficiency Level
    const learnerLevel = input.learnerLevel ?? this.inferLearnerLevel(rawGoal)

    // 3. Derive Curriculum Position & Phase
    const moduleIndex = input.moduleIndex ?? 1
    const totalModules = input.totalModules ?? 8
    const phaseName =
      input.phaseName ?? this.derivePhaseName(moduleIndex, totalModules, domainAnalysis.phases)

    // 4. Formulate Current Skill
    const skillName =
      input.currentSkillName ??
      this.extractSkillFromContext(input.moduleTitle ?? cleanGoal, moduleIndex)

    const skillSlug =
      input.currentSkillSlug ??
      skillName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')

    const targetDifficulty = this.calculateDifficulty(moduleIndex, totalModules, learnerLevel)

    // 5. Derive Learning Objective
    const learningObjective =
      input.learningObjective ??
      `Understand core principles, practical workflows, and application of ${skillName} in ${subject}.`

    // 6. Determine Content Type based on Learner Level & Curriculum Position
    const contentType: InstructionalContentType =
      input.contentTypePreference ??
      (input.practicalEmphasis
        ? 'PRACTICAL_DEMO'
        : input.conceptualDepth
          ? 'CONCEPTUAL'
          : moduleIndex <= 2
            ? 'COMPREHENSIVE_TUTORIAL'
            : moduleIndex >= totalModules - 1
              ? 'DEEP_DIVE'
              : 'STEP_BY_STEP')

    return {
      goal: rawGoal,
      domain,
      subject,
      learningObjective,
      currentSkill: {
        slug: skillSlug,
        name: skillName,
        description:
          input.currentSkillDescription ??
          `Instructional guide and pedagogical breakdown for ${skillName} within ${subject}.`,
        difficulty: targetDifficulty,
      },
      prerequisiteSkills: input.prerequisiteSkills ?? [],
      weakSkills: input.weakSkills ?? [],
      learnerLevel,
      targetDifficulty,
      curriculumContext: {
        moduleIndex,
        totalModules,
        moduleTitle: input.moduleTitle ?? `Module ${String(moduleIndex)}: ${skillName}`,
        phaseName,
      },
      contentType,
      language: input.language ?? 'en',
      durationPreferenceMinutes: {
        target: input.targetDurationMinutes ?? 20,
        min: Math.max(5, (input.targetDurationMinutes ?? 20) - 10),
        max: (input.targetDurationMinutes ?? 20) + 15,
      },
      contentPreferences: {
        practicalEmphasis: input.practicalEmphasis ?? true,
        conceptualDepth: input.conceptualDepth ?? true,
        projectBased: input.projectBased ?? false,
      },
    }
  }

  /**
   * Derives generic domain for novel, unseen inputs without hardcoded subjects.
   */
  private inferGeneralDomain(cleanGoal: string): string {
    const tokens = cleanGoal.split(/\s+/).filter((t) => t.length > 2)
    if (tokens.length >= 2) {
      return tokens
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    }
    return cleanGoal.charAt(0).toUpperCase() + cleanGoal.slice(1)
  }

  /**
   * Infers target proficiency level from natural language markers.
   */
  private inferLearnerLevel(text: string): LearnerProficiencyLevel {
    const lower = text.toLowerCase()
    if (
      lower.includes('advanced') ||
      lower.includes('expert') ||
      lower.includes('senior') ||
      lower.includes('deep dive')
    ) {
      return 'ADVANCED'
    }
    if (
      lower.includes('beginner') ||
      lower.includes('start') ||
      lower.includes('from scratch') ||
      lower.includes('basics')
    ) {
      return 'BEGINNER'
    }
    return 'INTERMEDIATE'
  }

  /**
   * Maps curriculum progression to pedagogical phase.
   */
  private derivePhaseName(
    moduleIndex: number,
    totalModules: number,
    phases?: [string, string, string, string],
  ): string {
    if (phases?.length === 4) {
      const idx = Math.min(3, Math.floor(((moduleIndex - 1) / Math.max(1, totalModules)) * 4))
      return phases[idx] ?? 'Foundations & Mental Models'
    }
    const ratio = moduleIndex / Math.max(1, totalModules)
    if (ratio <= 0.25) return 'Foundations & Mental Models'
    if (ratio <= 0.5) return 'Core Mechanics & Practical Techniques'
    if (ratio <= 0.75) return 'Advanced Workflows & Problem Solving'
    return 'Synthesis, Edge Cases & Mastery'
  }

  /**
   * Extracts clean skill name from module context.
   */
  private extractSkillFromContext(context: string, index: number): string {
    const clean = context
      .replace(/^(?:module|chapter|unit|section|lesson|phase)\s*\d*[:\-–]?\s*/i, '')
      .replace(/(?:overview|introduction|fundamentals|basics|advanced)\s*(?:to|of)?\s*/i, '')
      .trim()
    if (clean.length > 2) {
      return clean.charAt(0).toUpperCase() + clean.slice(1)
    }
    return `Core Competency Part ${String(index)}`
  }

  /**
   * Computes a 1-5 difficulty rating based on progression ratio and learner level.
   */
  private calculateDifficulty(
    moduleIndex: number,
    totalModules: number,
    level: LearnerProficiencyLevel,
  ): number {
    const base = Math.min(5, Math.max(1, Math.ceil((moduleIndex / Math.max(1, totalModules)) * 5)))
    if (level === 'BEGINNER') return Math.max(1, base - 1)
    if (level === 'ADVANCED') return Math.min(5, base + 1)
    return base
  }
}
