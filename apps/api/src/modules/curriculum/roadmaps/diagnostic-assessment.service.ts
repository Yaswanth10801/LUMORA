import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'
import { AiService } from '../../ai/ai.service'
import { AiSkillGeneratorService } from '../skills/ai-skill-generator.service'
import { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'
import { SkillGraphService } from '../skills/skill-graph.service'

import type { AuthenticatedUser } from '../../../common/authenticated-request'
import type { SkillMasteryStatus } from '../../../generated/prisma'

export type AssessmentTierLevel = 'FOUNDATION' | 'INTERMEDIATE' | 'ADVANCED'

export type DiagnosticQuestionType =
  | 'CONCEPTUAL_MCQ'
  | 'CODE_PREDICTION'
  | 'ERROR_IDENTIFICATION'
  | 'SCENARIO_BASED'
  | 'APPLICATION'

export interface DiagnosticQuestionItem {
  id: string
  skillId?: string
  skillSlug: string
  skillName: string
  difficulty: number
  level: AssessmentTierLevel
  prerequisiteSkills: string[]
  concept: string
  questionType: DiagnosticQuestionType
  prompt: string
  options: string[]
  correctOption?: number
  explanation?: string
}

export interface DiagnosticSessionResult {
  diagnosticId: string
  goalTitle: string
  domain: string
  category: string
  totalQuestions: number
  tierStructure: {
    foundationCount: number
    intermediateCount: number
    advancedCount: number
  }
  questions: DiagnosticQuestionItem[]
}

export interface DiagnosticEvaluationItem {
  questionId: string
  selectedOption: number
}

export interface TierScoreBreakdown {
  tier: AssessmentTierLevel
  totalQuestions: number
  correctCount: number
  scorePct: number
  status: 'MASTERED' | 'STRONG' | 'DEVELOPING' | 'WEAK' | 'UNKNOWN'
}

export interface AssessedSkillProfileItem {
  skillSlug: string
  skillName: string
  level: AssessmentTierLevel
  state: 'MASTERED' | 'STRONG' | 'DEVELOPING' | 'WEAK' | 'UNKNOWN' | 'MISSING'
  mastery: number
  confidence: 'LOW' | 'MEDIUM' | 'HIGH'
  assessed: boolean
  evidence?: string
  conceptualUnderstanding?: number | null
  practicalAbility?: number | null
  problemSolvingAbility?: number | null
}

export interface DiagnosticEvaluationResult {
  goalTitle: string
  scorePct: number
  overallScorePct: number
  totalQuestions: number
  correctCount: number
  skillCoveragePct: number
  knowledgeBreakpoint: {
    tier: AssessmentTierLevel
    skillSlug: string
    skillName: string
    rationale: string
  }
  recommendedStartingPoint: {
    skillSlug: string
    skillName: string
    level: AssessmentTierLevel
    rationale: string
  }
  tierBreakdown: TierScoreBreakdown[]
  skills: AssessedSkillProfileItem[]
  breakdown: {
    questionId: string
    skillSlug: string
    level: AssessmentTierLevel
    questionType: DiagnosticQuestionType
    isCorrect: boolean
    explanation: string
  }[]
  updatedSkills: {
    skillSlug: string
    mastery: number
    status: string
  }[]
}

@Injectable()
export class DiagnosticAssessmentService {
  private readonly logger = new Logger(DiagnosticAssessmentService.name)

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(SkillGraphService) private readonly skillGraph: SkillGraphService,
    @Inject(forwardRef(() => GoalDomainAnalyzerService))
    private readonly domainAnalyzer: GoalDomainAnalyzerService,
    @Inject(forwardRef(() => AiSkillGeneratorService))
    private readonly aiSkillGenerator: AiSkillGeneratorService,
  ) {
    void this.skillGraph
  }

  /**
   * Generates a progressive diagnostic assessment structured across:
   * BASIC (Foundation) -> INTERMEDIATE -> ADVANCED
   * based on the goal's domain and skill graph.
   */
  async generateDiagnosticForGoal(
    user: AuthenticatedUser,
    goalTitle: string,
    candidateSkills: {
      slug: string
      name: string
      description: string
      difficulty: number
      prerequisites?: string[]
    }[] = [],
  ): Promise<DiagnosticSessionResult> {
    const domainInfo = this.domainAnalyzer.analyzeGoal(goalTitle)

    // 1. Gather all required skills for the goal
    let allSkills = candidateSkills.length >= 6 ? candidateSkills : []
    if (allSkills.length === 0) {
      try {
        const generated = await this.aiSkillGenerator.generateGraph(user, {
          goal: goalTitle,
          domain: domainInfo.domain,
          hoursPerWeek: 10,
          durationWeeks: 12,
        })
        allSkills = generated.skills.map((s) => {
          const rawPrereqs =
            'prerequisiteSlugs' in s
              ? (s as { prerequisiteSlugs?: unknown }).prerequisiteSlugs
              : undefined
          const prerequisites = Array.isArray(rawPrereqs)
            ? rawPrereqs.filter((p): p is string => typeof p === 'string')
            : []
          return {
            slug: s.slug,
            name: s.name,
            description: s.description,
            difficulty: s.difficulty,
            prerequisites,
          }
        })
      } catch (err) {
        this.logger.warn(
          `Could not generate skill graph dynamically for diagnostic: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }

    if (allSkills.length === 0) {
      allSkills = [
        {
          slug: 'core-foundations',
          name: 'Core Foundations & Mental Models',
          description: `Fundamental primitives and principles of ${goalTitle}`,
          difficulty: 1,
        },
        {
          slug: 'syntax-primitives',
          name: 'Syntax, Operations & Workflows',
          description: `Standard syntax, keywords, and execution rules in ${goalTitle}`,
          difficulty: 2,
        },
        {
          slug: 'intermediate-applications',
          name: 'Applied Methodologies & Operations',
          description: `Multi-component composition and common practical tasks`,
          difficulty: 3,
        },
        {
          slug: 'data-flow-architecture',
          name: 'Structural Patterns & Data Handling',
          description: `State management, structuring, and error resilience`,
          difficulty: 3,
        },
        {
          slug: 'advanced-optimization',
          name: 'Advanced Optimization & Edge Cases',
          description: `Deep diagnostics, efficiency, and scale considerations`,
          difficulty: 4,
        },
        {
          slug: 'synthesis-capstone',
          name: 'System Integration & Portfolio Capstone',
          description: `End-to-end practical execution and production best practices`,
          difficulty: 5,
        },
      ]
    }

    // 2. Partition skills into 3 tiers: Foundation (diff 1-2), Intermediate (diff 3), Advanced (diff 4-5)
    const foundationPool = allSkills.filter((s) => s.difficulty <= 2)
    const intermediatePool = allSkills.filter((s) => s.difficulty === 3)
    const advancedPool = allSkills.filter((s) => s.difficulty >= 4)

    const selectedFoundation = (
      foundationPool.length >= 2 ? foundationPool.slice(0, 2) : allSkills.slice(0, 2)
    ).map((s) => ({
      ...s,
      level: 'FOUNDATION' as AssessmentTierLevel,
      questionType: 'CONCEPTUAL_MCQ' as DiagnosticQuestionType,
    }))

    const selectedIntermediate = (
      intermediatePool.length >= 2 ? intermediatePool.slice(0, 2) : allSkills.slice(2, 4)
    ).map((s) => ({
      ...s,
      level: 'INTERMEDIATE' as AssessmentTierLevel,
      questionType: (domainInfo.category === 'PROGRAMMING' || domainInfo.category === 'DATA_SQL'
        ? 'APPLICATION'
        : 'SCENARIO_BASED') as DiagnosticQuestionType,
    }))

    const selectedAdvanced = (
      advancedPool.length >= 2 ? advancedPool.slice(0, 2) : allSkills.slice(4, 6)
    ).map((s) => ({
      ...s,
      level: 'ADVANCED' as AssessmentTierLevel,
      questionType: (domainInfo.category === 'PROGRAMMING'
        ? 'ERROR_IDENTIFICATION'
        : 'SCENARIO_BASED') as DiagnosticQuestionType,
    }))

    const tieredTargets = [...selectedFoundation, ...selectedIntermediate, ...selectedAdvanced]

    const goalSlug = goalTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 24)

    // 3. Create or find internal Resource anchor
    const resource = await this.prisma.resource.upsert({
      where: {
        type_externalId: {
          type: 'ARTICLE',
          externalId: `diagnostic-${goalSlug}`,
        },
      },
      update: {
        title: `Progressive Knowledge Diagnostic: ${goalTitle}`,
      },
      create: {
        type: 'ARTICLE',
        externalId: `diagnostic-${goalSlug}`,
        url: `internal://diagnostic/${goalSlug}`,
        title: `Progressive Knowledge Diagnostic: ${goalTitle}`,
        description: `Multi-tier baseline knowledge assessment (Basic -> Intermediate -> Advanced) for "${goalTitle}".`,
      },
    })

    // 4. Synthesize questions via AI or Domain-Aware Psychometric Synthesis
    let rawQuestions: {
      skillSlug: string
      level: AssessmentTierLevel
      difficulty: number
      questionType: DiagnosticQuestionType
      concept: string
      prompt: string
      options: string[]
      correctOption: number
      explanation: string
    }[] = []

    const promptVariables = {
      systemPrompt: `You are Lumora's Adaptive Knowledge-Estimation Psychometrician.
Generate exactly ${String(tieredTargets.length)} structured diagnostic questions ordered from:
1. FOUNDATION (Basic concepts, syntax, mental models)
2. INTERMEDIATE (Practitioner workflows, data operations, applied problem solving)
3. ADVANCED (Architecture tradeoffs, optimization, edge cases, error resilience)

Goal: "${goalTitle}"
Domain: ${domainInfo.domain} (${domainInfo.category})

Target Skills by Tier:
${tieredTargets.map((t, idx) => `${String(idx + 1)}. [Tier: ${t.level}] [Type: ${t.questionType}] [Skill: ${t.slug}] ${t.name}: ${t.description}`).join('\n')}

RULES:
1. Each question must have exactly 4 options. Exactly ONE option must be correct.
2. The options must test genuine understanding, not trivial recall.
3. Diagnostic distractors must reflect common learner misconceptions.
4. Output valid JSON matching this schema:
{
  "questions": [
    {
      "skillSlug": "skill-slug",
      "level": "FOUNDATION",
      "difficulty": 1,
      "questionType": "CONCEPTUAL_MCQ",
      "concept": "Primary concept tested",
      "prompt": "Clear, direct question prompt",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctOption": 0,
      "explanation": "Clear explanation of why this answer is correct and what the misconception was."
    }
  ]
}
DO NOT output markdown code blocks or prose outside JSON.`,
      query: `Generate the progressive diagnostic assessment for: "${goalTitle}".`,
    }

    try {
      const aiResponse = await this.aiService.chat(user, {
        templateId: 'tutor.chat',
        templateVersion: 1,
        variables: promptVariables,
        cache: false,
        bypassCache: true,
      })

      const raw = aiResponse.content.trim()
      const jsonStart = raw.indexOf('{')
      const jsonEnd = raw.lastIndexOf('}')
      if (jsonStart !== -1 && jsonEnd !== -1) {
        const parsed: unknown = JSON.parse(raw.slice(jsonStart, jsonEnd + 1))
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          'questions' in parsed &&
          Array.isArray(parsed.questions) &&
          parsed.questions.length >= 3
        ) {
          rawQuestions = parsed.questions as typeof rawQuestions
        }
      }
    } catch (err) {
      this.logger.warn(
        `AI progressive diagnostic generation fallback triggered: ${err instanceof Error ? err.message : String(err)}`,
      )
    }

    // 5. Fallback Domain-Specific Psychometric Synthesis if AI is offline
    if (rawQuestions.length === 0) {
      rawQuestions = tieredTargets.map((t) => {
        return this.synthesizeFallbackQuestion(goalTitle, domainInfo.category, t)
      })
    }

    // 6. Persist Quiz and Questions in Database
    const quiz = await this.prisma.quiz.create({
      data: {
        resourceId: resource.id,
        title: `Progressive Knowledge Assessment: ${goalTitle}`,
        skillSlug: tieredTargets[0]?.slug ?? 'foundations',
      },
    })

    const questions: DiagnosticQuestionItem[] = []

    const fallbackTarget = tieredTargets[0]
    if (!fallbackTarget) {
      throw new Error(`No diagnostic target skills available for "${goalTitle}"`)
    }

    for (const q of rawQuestions) {
      const matchedTarget = tieredTargets.find((t) => t.slug === q.skillSlug) ?? fallbackTarget
      const questionRecord = await this.prisma.quizQuestion.create({
        data: {
          quizId: quiz.id,
          prompt: q.prompt,
          type: q.questionType,
          options: q.options,
          correctOption: q.correctOption,
          explanations: { [q.correctOption]: q.explanation },
          skillSlug: q.skillSlug || matchedTarget.slug,
          difficulty: q.difficulty || matchedTarget.difficulty || 1,
        },
      })

      questions.push({
        id: questionRecord.id,
        skillSlug: questionRecord.skillSlug,
        skillName: matchedTarget.name,
        difficulty: questionRecord.difficulty,
        level: q.level,
        prerequisiteSkills: matchedTarget.prerequisites ?? [],
        concept: q.concept || matchedTarget.name,
        questionType: questionRecord.type as DiagnosticQuestionType,
        prompt: questionRecord.prompt,
        options: questionRecord.options as string[],
        correctOption: questionRecord.correctOption,
        explanation: q.explanation,
      })
    }

    return {
      diagnosticId: quiz.id,
      goalTitle,
      domain: domainInfo.domain,
      category: domainInfo.category,
      totalQuestions: questions.length,
      tierStructure: {
        foundationCount: questions.filter((q) => q.level === 'FOUNDATION').length,
        intermediateCount: questions.filter((q) => q.level === 'INTERMEDIATE').length,
        advancedCount: questions.filter((q) => q.level === 'ADVANCED').length,
      },
      questions,
    }
  }

  /**
   * Evaluates diagnostic answers, computes the knowledge breakpoint, and updates UserSkillState
   * with explicit skill-level evidence without extrapolating to untested skills.
   */
  async evaluateDiagnostic(
    userId: string,
    diagnosticId: string,
    answers: DiagnosticEvaluationItem[],
  ): Promise<DiagnosticEvaluationResult> {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: diagnosticId },
      include: { questions: true },
    })

    if (!quiz) {
      throw new Error(`Diagnostic assessment ${diagnosticId} not found`)
    }

    const questionResults: {
      questionId: string
      skillSlug: string
      level: AssessmentTierLevel
      questionType: DiagnosticQuestionType
      isCorrect: boolean
      explanation: string
      difficulty: number
    }[] = []

    let correctCount = 0
    const testedSkillSlugs = new Set<string>()

    for (const ans of answers) {
      const q = quiz.questions.find((quest) => quest.id === ans.questionId)
      if (!q) continue

      testedSkillSlugs.add(q.skillSlug)
      const isCorrect = ans.selectedOption === q.correctOption
      if (isCorrect) correctCount++

      const explanations =
        q.explanations !== null && typeof q.explanations === 'object'
          ? (q.explanations as Record<string, string>)
          : {}
      const explanation =
        explanations[String(q.correctOption)] ??
        (isCorrect ? 'Correct application of domain concept.' : 'Incorrect option chosen.')

      // Infer level from difficulty
      const level: AssessmentTierLevel =
        q.difficulty <= 2 ? 'FOUNDATION' : q.difficulty === 3 ? 'INTERMEDIATE' : 'ADVANCED'

      questionResults.push({
        questionId: q.id,
        skillSlug: q.skillSlug,
        level,
        questionType: q.type as DiagnosticQuestionType,
        isCorrect,
        explanation,
        difficulty: q.difficulty,
      })

      // Update UserSkillState with verified evidence (NO EXTRAPOLATION)
      // If correct: mastery = 0.90, state = MASTERED, confidence = 0.85
      // If incorrect: mastery = 0.28, state = WEAK, confidence = 0.85
      try {
        await this.recordVerifiedSkillEvidence(userId, q.skillSlug, isCorrect)
      } catch (err) {
        this.logger.warn(
          `Could not update UserSkillState for ${q.skillSlug}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }

    const totalQuestions = quiz.questions.length || 1
    const overallScorePct = Math.round((correctCount / totalQuestions) * 100)

    // 1. Group performance by tier
    const tiers: AssessmentTierLevel[] = ['FOUNDATION', 'INTERMEDIATE', 'ADVANCED']
    const tierBreakdown: TierScoreBreakdown[] = tiers.map((tier) => {
      const tierQuestions = questionResults.filter((r) => r.level === tier)
      const tierTotal = tierQuestions.length
      const tierCorrect = tierQuestions.filter((r) => r.isCorrect).length
      const scorePct = tierTotal > 0 ? Math.round((tierCorrect / tierTotal) * 100) : 0

      let status: TierScoreBreakdown['status'] = 'UNKNOWN'
      if (tierTotal === 0) status = 'UNKNOWN'
      else if (scorePct >= 80) status = 'MASTERED'
      else if (scorePct >= 60) status = 'STRONG'
      else if (scorePct >= 40) status = 'DEVELOPING'
      else status = 'WEAK'

      return {
        tier,
        totalQuestions: tierTotal,
        correctCount: tierCorrect,
        scorePct,
        status,
      }
    })

    // 2. Identify Knowledge Breakpoint (where knowledge breaks down)
    const emptyTier = (tier: AssessmentTierLevel): TierScoreBreakdown => ({
      tier,
      totalQuestions: 0,
      correctCount: 0,
      scorePct: 0,
      status: 'UNKNOWN',
    })
    const foundationTier =
      tierBreakdown.find((t) => t.tier === 'FOUNDATION') ?? emptyTier('FOUNDATION')
    const intermediateTier =
      tierBreakdown.find((t) => t.tier === 'INTERMEDIATE') ?? emptyTier('INTERMEDIATE')
    const advancedTier = tierBreakdown.find((t) => t.tier === 'ADVANCED') ?? emptyTier('ADVANCED')

    let breakpointTier: AssessmentTierLevel = 'FOUNDATION'
    let breakpointSkillSlug =
      questionResults.find((r) => r.level === 'FOUNDATION' && !r.isCorrect)?.skillSlug ??
      questionResults[0]?.skillSlug ??
      'foundations'
    let breakpointRationale =
      'Foundational primitives and core mental models show gaps. The roadmap will establish a rock-solid foundation before introducing complex workflows.'

    if (foundationTier.status === 'MASTERED' || foundationTier.status === 'STRONG') {
      if (intermediateTier.status === 'WEAK' || intermediateTier.status === 'DEVELOPING') {
        breakpointTier = 'INTERMEDIATE'
        breakpointSkillSlug =
          questionResults.find((r) => r.level === 'INTERMEDIATE' && !r.isCorrect)?.skillSlug ??
          questionResults.find((r) => r.level === 'INTERMEDIATE')?.skillSlug ??
          'intermediate-applications'
        breakpointRationale =
          'You demonstrated strong understanding of basic foundations, but your assessment indicates gaps in intermediate practical workflows.'
      } else if (
        advancedTier.status === 'WEAK' ||
        advancedTier.status === 'DEVELOPING' ||
        advancedTier.totalQuestions === 0
      ) {
        breakpointTier = 'ADVANCED'
        breakpointSkillSlug =
          questionResults.find((r) => r.level === 'ADVANCED' && !r.isCorrect)?.skillSlug ??
          questionResults.find((r) => r.level === 'ADVANCED')?.skillSlug ??
          'advanced-architecture'
        breakpointRationale =
          'Foundations and core practical skills are solid. The curriculum will accelerate directly to advanced patterns, performance, and specialization.'
      } else {
        breakpointTier = 'ADVANCED'
        breakpointSkillSlug =
          questionResults.find((r) => r.level === 'ADVANCED')?.skillSlug ?? 'capstone-synthesis'
        breakpointRationale =
          'Demonstrated comprehensive mastery across evaluated tiers. The roadmap will focus on capstone synthesis and production-grade mastery.'
      }
    }

    // 3. Recommended Starting Point
    const recommendedStartingPoint = {
      skillSlug: breakpointSkillSlug,
      skillName: breakpointSkillSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      level: breakpointTier,
      rationale: breakpointRationale,
    }

    // 4. Construct Full Assessed Skills Profile (Tested + Untested in Goal)
    // Gather all goal skills to calculate true coverage (rule 7: Untested skills remain UNKNOWN)
    const goalTitle = quiz.title
      .replace('Progressive Knowledge Assessment: ', '')
      .replace('Adaptive Diagnostic: ', '')
    const domainInfo = this.domainAnalyzer.analyzeGoal(goalTitle)
    let allGraphSkills: { id: string; name: string; diff: number }[] = []
    const maybeSynth = (
      this.domainAnalyzer as {
        synthesizeSkills?: (
          goal: string,
          category: string,
          level: number,
        ) => { slug?: string; id?: string; name: string; difficulty?: number }[]
      }
    ).synthesizeSkills
    if (typeof maybeSynth === 'function') {
      const syn = maybeSynth(goalTitle, domainInfo.category, 1)
      allGraphSkills = syn.map((s) => ({
        id: s.slug ?? s.id ?? 'unknown-skill',
        name: s.name,
        diff: s.difficulty ?? 2,
      }))
    } else {
      const baseSlug = (domainInfo.subject || goalTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-')
      allGraphSkills = [
        { id: `${baseSlug}-core`, name: 'Core Foundations', diff: 1 },
        { id: `${baseSlug}-syntax`, name: 'Mechanics & Syntax', diff: 2 },
        { id: `${baseSlug}-intermediate`, name: 'Applied Workflows', diff: 3 },
        { id: `${baseSlug}-advanced`, name: 'Advanced Mastery', diff: 4 },
      ]
    }
    const totalGoalSkillsCount = Math.max(allGraphSkills.length, testedSkillSlugs.size)

    const skillCoveragePct = Math.round((testedSkillSlugs.size / totalGoalSkillsCount) * 100)

    const assessedSkillsList: AssessedSkillProfileItem[] = []

    // Add tested skills with their verified evidence
    for (const q of questionResults) {
      const isMastered = q.isCorrect
      assessedSkillsList.push({
        skillSlug: q.skillSlug,
        skillName: q.skillSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        level: q.level,
        state: isMastered ? 'MASTERED' : 'WEAK',
        mastery: isMastered ? 0.9 : 0.28,
        confidence: 'HIGH',
        assessed: true,
        evidence: isMastered
          ? 'Demonstrated in progressive diagnostic'
          : 'Diagnostic identified misconception or gap',
        conceptualUnderstanding: isMastered ? 0.95 : 0.3,
        practicalAbility: isMastered ? 0.85 : 0.25,
        problemSolvingAbility: isMastered ? 0.85 : 0.2,
      })
    }

    // Add untested skills from goal taxonomy as UNKNOWN (Rule 7 & 9: UNKNOWN != MASTERED)
    for (const gSkill of allGraphSkills) {
      if (!testedSkillSlugs.has(gSkill.id)) {
        const level: AssessmentTierLevel =
          gSkill.diff <= 2 ? 'FOUNDATION' : gSkill.diff === 3 ? 'INTERMEDIATE' : 'ADVANCED'
        assessedSkillsList.push({
          skillSlug: gSkill.id,
          skillName: gSkill.name,
          level,
          state: 'UNKNOWN',
          mastery: 0.0,
          confidence: 'LOW',
          assessed: false,
          evidence: 'Not evaluated in diagnostic',
          conceptualUnderstanding: null,
          practicalAbility: null,
          problemSolvingAbility: null,
        })
      }
    }

    // 5. Record QuizAttempt
    await this.prisma.quizAttempt.create({
      data: {
        userId,
        quizId: quiz.id,
        scorePct: overallScorePct,
        answers: questionResults,
      },
    })

    const updatedSkills = assessedSkillsList
      .filter((s) => s.assessed)
      .map((s) => ({
        skillSlug: s.skillSlug,
        mastery: s.mastery,
        status: s.state,
      }))

    return {
      goalTitle,
      scorePct: overallScorePct,
      overallScorePct,
      totalQuestions,
      correctCount,
      skillCoveragePct,
      knowledgeBreakpoint: {
        tier: breakpointTier,
        skillSlug: breakpointSkillSlug,
        skillName: recommendedStartingPoint.skillName,
        rationale: breakpointRationale,
      },
      recommendedStartingPoint,
      tierBreakdown,
      skills: assessedSkillsList,
      breakdown: questionResults.map((r) => ({
        questionId: r.questionId,
        skillSlug: r.skillSlug,
        level: r.level,
        questionType: r.questionType,
        isCorrect: r.isCorrect,
        explanation: r.explanation,
      })),
      updatedSkills,
    }
  }

  /**
   * Updates UserSkillState with verified evidence from diagnostic evaluation.
   */
  private async recordVerifiedSkillEvidence(userId: string, skillSlug: string, isCorrect: boolean) {
    let skill = await this.prisma.skill.findUnique({ where: { slug: skillSlug } })
    skill ??= await this.prisma.skill.create({
      data: {
        slug: skillSlug,
        name: skillSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        description: `Skill record for ${skillSlug}`,
        domain: 'Curriculum',
        difficulty: isCorrect ? 2 : 1,
      },
    })

    const verifiedMastery = isCorrect ? 0.9 : 0.28
    const verifiedStatus: SkillMasteryStatus = isCorrect ? 'MASTERED' : 'DEVELOPING'

    await this.prisma.userSkillState.upsert({
      where: {
        userId_skillId: {
          userId,
          skillId: skill.id,
        },
      },
      update: {
        mastery: verifiedMastery,
        status: verifiedStatus,
        confidence: 0.85,
        exposureCount: { increment: 1 },
        ...(isCorrect ? { successCount: { increment: 1 } } : { failureCount: { increment: 1 } }),
        lastAssessedAt: new Date(),
      },
      create: {
        userId,
        skillId: skill.id,
        mastery: verifiedMastery,
        status: verifiedStatus,
        confidence: 0.85,
        exposureCount: 1,
        successCount: isCorrect ? 1 : 0,
        failureCount: isCorrect ? 0 : 1,
        lastAssessedAt: new Date(),
      },
    })
  }

  /**
   * Domain-specific fallback psychometric question generator across Foundation, Intermediate, and Advanced tiers.
   */
  private synthesizeFallbackQuestion(
    goalTitle: string,
    category: string,
    target: {
      slug: string
      name: string
      description: string
      difficulty: number
      level: AssessmentTierLevel
      questionType: DiagnosticQuestionType
    },
  ) {
    const isJava =
      category === 'PROGRAMMING' &&
      (goalTitle.toLowerCase().includes('java') || target.slug.includes('java'))
    const isSql = category === 'DATA_SQL'
    const isPhoto = category === 'CREATIVE_ARTS'
    const isAnatomy = category === 'HEALTH_MEDICAL'

    if (isJava) {
      if (target.level === 'FOUNDATION') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ' as DiagnosticQuestionType,
          concept: 'Java Primitive Types & Memory Stack',
          prompt:
            'In Java, which statement correctly describes the difference between primitive data types (such as int, double) and reference types (such as String, Object)?',
          options: [
            'Primitives directly store binary values on the call stack, while reference variables store a memory address pointing to an object allocated on the heap.',
            'Primitives and reference objects are stored identically in the heap with automatic garbage collection references.',
            'Reference types cannot be passed into methods by value, whereas primitive types are always passed by reference.',
            'Primitives require explicit constructor calls via the new keyword before usage in memory.',
          ],
          correctOption: 0,
          explanation:
            'In Java, primitives (int, boolean, etc.) hold raw values directly on the stack, whereas references hold pointers to heap-allocated objects.',
        }
      } else if (target.level === 'INTERMEDIATE') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 3,
          questionType: 'APPLICATION' as DiagnosticQuestionType,
          concept: 'Java Collections & Array Iteration',
          prompt:
            'When designing an in-memory lookup cache in Java that requires fast O(1) average key lookups and prevents duplicate keys, which data structure is standard?',
          options: [
            'HashMap or HashSet utilizing consistent hashCode() and equals() contracts.',
            'ArrayList using linear indexOf sequential scans.',
            'LinkedList requiring bidirectional node traversal for each lookup.',
            'A fixed primitive array using manual linear probing without hashing.',
          ],
          correctOption: 0,
          explanation:
            'Java HashMap and HashSet provide average O(1) amortized lookup complexity by hashing keys into buckets based on hashCode() and equals().',
        }
      } else {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 4,
          questionType: 'ERROR_IDENTIFICATION' as DiagnosticQuestionType,
          concept: 'OOP Polymorphism & Interface Contracts',
          prompt:
            'In Java object-oriented design, why does violating the Liskov Substitution Principle (LSP) in class inheritance hierarchies cause runtime defects?',
          options: [
            'Subtypes that alter expected pre-conditions or invariants will break client code relying on the supertype interface contract.',
            'The JVM will fail to compile any class that overrides a non-abstract public method.',
            'Inheriting from an abstract class causes automatic memory leaks during garbage collection sweeps.',
            'Subclasses in Java are not permitted to implement custom instance methods beyond their parent.',
          ],
          correctOption: 0,
          explanation:
            'LSP guarantees that objects of a superclass should be replaceable with objects of its subclasses without altering application correctness.',
        }
      }
    }

    if (isSql) {
      if (target.level === 'FOUNDATION') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ' as DiagnosticQuestionType,
          concept: 'SELECT Filtering & WHERE Predicates',
          prompt:
            'In SQL relational queries, what is the precise operational difference between the WHERE clause and the HAVING clause?',
          options: [
            'WHERE filters individual rows prior to grouping, while HAVING filters aggregated group results after GROUP BY calculation.',
            'WHERE only works with aggregate functions (COUNT, SUM), while HAVING operates on individual rows.',
            'WHERE requires an explicit table index, while HAVING operates on unindexed views.',
            'HAVING is evaluated before the FROM clause, whereas WHERE is evaluated after ORDER BY.',
          ],
          correctOption: 0,
          explanation:
            'The WHERE clause filters raw rows before aggregation, whereas HAVING evaluates predicates on aggregated groups created by GROUP BY.',
        }
      } else if (target.level === 'INTERMEDIATE') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 3,
          questionType: 'APPLICATION' as DiagnosticQuestionType,
          concept: 'Multi-Table JOINs & Relational Algebra',
          prompt:
            'If you execute a LEFT OUTER JOIN between table A (users) and table B (orders), what will the result set contain for users who have placed zero orders?',
          options: [
            'All rows from table A will appear, with NULL values populated for all selected columns of table B.',
            'Users with zero orders are completely eliminated from the output result set.',
            'The query aborts with a foreign key constraint violation error at runtime.',
            'Table B creates synthetic dummy records with zeroed integer identifiers.',
          ],
          correctOption: 0,
          explanation:
            'A LEFT JOIN preserves every row from the left table; when no matching row exists in the right table, right-side columns return NULL.',
        }
      } else {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 4,
          questionType: 'APPLICATION' as DiagnosticQuestionType,
          concept: 'Window Functions & Analytical Partitioning',
          prompt:
            'What distinguishes a SQL Window Function (e.g. ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY salary DESC)) from a standard GROUP BY aggregate?',
          options: [
            'Window functions compute analytical calculations across row subsets without collapsing individual rows into a single summary output row.',
            'Window functions permanently write partitions to physical disk storage before returning data.',
            'Window functions cannot be combined with ORDER BY or sorting expressions.',
            'Window functions only operate on non-numeric character strings.',
          ],
          correctOption: 0,
          explanation:
            'Unlike GROUP BY which aggregates rows into a single row per group, window functions retain each row while calculating running metrics.',
        }
      }
    }

    if (isPhoto) {
      if (target.level === 'FOUNDATION') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ' as DiagnosticQuestionType,
          concept: 'Exposure Triangle Mechanics',
          prompt:
            'In photographic exposure, what optical tradeoff occurs when opening the lens aperture to a wider f-stop such as f/1.8 compared to f/11?',
          options: [
            'More light reaches the sensor and the depth of field becomes shallower (blurring the background), whereas f/11 yields greater depth of field.',
            'Opening to f/1.8 increases camera shake motion blur without altering light transmission.',
            'A wider aperture f/1.8 causes digital grain noise identical to increasing sensor ISO.',
            'Wider apertures decrease illumination and darken the corners of the sensor frame.',
          ],
          correctOption: 0,
          explanation:
            'Wider apertures (lower f-numbers) let in more light and produce a shallow depth of field with creamy background bokeh.',
        }
      } else if (target.level === 'INTERMEDIATE') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 3,
          questionType: 'SCENARIO_BASED' as DiagnosticQuestionType,
          concept: 'Lighting Ratios & Scene Contrast',
          prompt:
            'When capturing outdoor portraiture under harsh midday direct sunlight, how do professional photographers eliminate unflattering eye and chin shadows?',
          options: [
            'By using a diffusion scrim overhead or a reflector / fill flash to balance the high contrast ratio.',
            'By increasing the camera ISO to 6400 to overpower the sun.',
            'By switching the camera sensor mode from RAW to compressed JPEG.',
            'By using an ultra-wide angle lens positioned inches from the subject.',
          ],
          correctOption: 0,
          explanation:
            'Diffusers soften direct sunlight while fill lights/reflectors bounce light into harsh shadows to manage scene dynamic range.',
        }
      } else {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 4,
          questionType: 'APPLICATION' as DiagnosticQuestionType,
          concept: 'RAW Dynamic Range & Color Post-Processing',
          prompt:
            'Why do professional photographers shoot in uncompressed RAW format rather than camera-generated JPEG for critical post-processing?',
          options: [
            'RAW records the sensor unclipped 12-to-14-bit tonal data, allowing highlight recovery and white balance adjustment without severe banding or compression artifacts.',
            'RAW formats apply permanent noise reduction algorithms directly at sensor readout.',
            'RAW files are universally smaller in file size than 8-bit JPEG images.',
            'RAW images bypass lens focal length optical properties.',
          ],
          correctOption: 0,
          explanation:
            'RAW preserves the full bit depth and dynamic range of the sensor, giving maximum latitude for exposure recovery and non-destructive grading.',
        }
      }
    }

    if (isAnatomy) {
      if (target.level === 'FOUNDATION') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 1,
          questionType: 'CONCEPTUAL_MCQ' as DiagnosticQuestionType,
          concept: 'Anatomical Planes & Spatial Terminology',
          prompt:
            'In human anatomical nomenclature, which plane bisects the body vertically into anterior (front) and posterior (back) halves?',
          options: [
            'The Coronal (Frontal) Plane.',
            'The Sagittal (Median) Plane.',
            'The Transverse (Horizontal) Axial Plane.',
            'The Oblique Polar Plane.',
          ],
          correctOption: 0,
          explanation:
            'The Coronal (frontal) plane separates anterior and posterior sections, while the Sagittal plane divides left and right.',
        }
      } else if (target.level === 'INTERMEDIATE') {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 3,
          questionType: 'APPLICATION' as DiagnosticQuestionType,
          concept: 'Circulatory Hemodynamics & Valve Mechanics',
          prompt:
            'During ventricular systole in human cardiac physiology, which state correctly describes the atrioventricular (AV) and semilunar heart valves?',
          options: [
            'The AV valves (mitral and tricuspid) close to prevent backflow into the atria, while the aortic and pulmonary semilunar valves open to eject blood.',
            'Both AV and semilunar valves remain open simultaneously during maximum ejection velocity.',
            'The AV valves open while semilunar valves snap shut to fill the coronary sinus.',
            'All four valves close permanently during the ventricular contraction interval.',
          ],
          correctOption: 0,
          explanation:
            'During ventricular contraction (systole), AV valves close (producing the S1 heart sound) and semilunar valves open as pressure exceeds aortic pressure.',
        }
      } else {
        return {
          skillSlug: target.slug,
          level: target.level,
          difficulty: 4,
          questionType: 'SCENARIO_BASED' as DiagnosticQuestionType,
          concept: 'Neurological Signaling & Autonomic Integration',
          prompt:
            'How do the sympathetic and parasympathetic divisions of the autonomic nervous system interact to regulate resting cardiac output and vascular tone?',
          options: [
            'Sympathetic adrenergic stimulation increases heart rate and contractility via beta-1 receptors, while parasympathetic vagal acetylcholine slows sinoatrial nodal firing.',
            'Parasympathetic pathways trigger systemic arteriolar vasoconstriction while sympathetic tone is inactive.',
            'Both divisions secrete identical neurotransmitters into cardiac pacemakers without antagonistic feedback.',
            'Autonomic fibers only innervate voluntary striated skeletal musculature.',
          ],
          correctOption: 0,
          explanation:
            'Sympathetic tone releases norepinephrine to accelerate heart rate (fight-or-flight), counterbalanced by parasympathetic vagal stimulation via acetylcholine.',
        }
      }
    }

    // Default Domain-Agnostic Generation
    const isFoundation = target.level === 'FOUNDATION'
    const isIntermediate = target.level === 'INTERMEDIATE'

    return {
      skillSlug: target.slug,
      level: target.level,
      difficulty: target.difficulty,
      questionType: target.questionType,
      concept: target.name,
      prompt: isFoundation
        ? `In the foundational study of ${target.name} for ${goalTitle}, what is the central core principle or fundamental concept?`
        : isIntermediate
          ? `When applying ${target.name} to practical scenarios in ${goalTitle}, what standard methodology ensures consistency and reliability?`
          : `In advanced mastery of ${target.name}, what design tradeoff or edge case must be accounted for?`,
      options: [
        `Establishing structured, verifiable mental models and adhering to core domain standards for ${target.name}.`,
        `Skipping initial prerequisite validation to minimize upfront conceptual overhead.`,
        `Relying purely on unguided trial and error without structured diagnostic checkpoints.`,
        `Coupling disparate domain boundaries without defining clear interfaces.`,
      ],
      correctOption: 0,
      explanation: `Mastering ${target.name} requires establishing robust mental models and applying verified domain best practices.`,
    }
  }
}
