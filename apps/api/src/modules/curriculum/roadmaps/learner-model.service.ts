import { Inject, Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'
import { SkillMasteryService } from '../../analytics/services/skill-mastery.service'
import { MemoryExtractorService } from '../../tutor/memory/memory-extractor.service'

export interface SkillKnowledgeSnapshot {
  skillSlug: string
  skillName: string
  domain: string
  mastery: number // 0.00 to 1.00
  conceptualUnderstanding: number | null // 0.00 to 1.00 or null if no evidence
  practicalAbility: number | null // 0.00 to 1.00 or null if no evidence
  problemSolvingAbility: number | null // 0.00 to 1.00 or null if no evidence
  confidence: number // 0.00 to 1.00
  decayDays?: number | undefined // days since last practice or 0
  state:
    | 'UNKNOWN'
    | 'LOCKED'
    | 'AVAILABLE'
    | 'LEARNING'
    | 'DEVELOPING'
    | 'PROFICIENT'
    | 'MASTERED'
    | 'REVIEW_DUE'
  understands: string[]
  strugglesWith: string[]
  evidence: string[]
  learningHistory: {
    exposureCount: number
    successCount: number
    failureCount: number
    lastStudiedAt: Date | null
    quizzesAttempted: number
    exercisesSolved: number
  }
}

export interface LearnerKnowledgeModel {
  userId: string
  skills: Map<string, SkillKnowledgeSnapshot>
  globalStrengths: string[]
  globalWeaknesses: string[]
  globalMisconceptions: string[]
  selfReportedBackground?: string | undefined
}

@Injectable()
export class LearnerModelService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SkillMasteryService) private readonly masteryService: SkillMasteryService,
    @Inject(MemoryExtractorService) private readonly memoryExtractor: MemoryExtractorService,
  ) {}

  /**
   * Compiles a comprehensive, multi-dimensional learner model for the specified user and target skills.
   * Pulls real data from UserSkillState, SkillMastery, QuizAttempts, ExerciseAttempts, and LearningMemories.
   * Does NOT fabricate evidence when data is unavailable.
   */
  async buildLearnerModel(
    userId: string,
    targetSkillSlugs: string[],
    selfReportedDescription?: string,
  ): Promise<LearnerKnowledgeModel> {
    const skillsMap = new Map<string, SkillKnowledgeSnapshot>()

    // 1. Fetch user's registered skill states
    const userSkillStates = await this.prisma.userSkillState.findMany({
      where: { userId },
      include: { skill: true },
    })
    const skillStateBySlug = new Map(userSkillStates.map((s) => [s.skill.slug, s]))

    // 2. Fetch multi-source analytics masteries
    const userMasteries = await this.masteryService.getUserMasteries(userId)
    const masteryBySlug = new Map(userMasteries.map((m) => [m.skillSlug, m]))

    // 3. Fetch past quiz attempts and answers
    const quizAttempts = await this.prisma.quizAttempt.findMany({
      where: { userId },
      include: { quiz: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    })

    // 4. Fetch past exercise attempts
    const exerciseAttempts = await this.prisma.exerciseAttempt.findMany({
      where: { userId },
      include: { exercise: true },
      take: 20,
    })

    // 5. Fetch durable learning memories (strengths, weaknesses, misconceptions)
    const memories = await this.memoryExtractor.listUserMemories(userId)
    const globalStrengths: string[] = []
    const globalWeaknesses: string[] = []
    const globalMisconceptions: string[] = []

    for (const mem of memories) {
      if (mem.category === 'strength') globalStrengths.push(mem.content)
      else if (mem.category === 'weakness') globalWeaknesses.push(mem.content)
      else if (mem.category === 'misconception') globalMisconceptions.push(mem.content)
    }

    // 6. Fetch canonical skill records for metadata
    const dbSkills = await this.prisma.skill.findMany({
      where: {
        slug: { in: targetSkillSlugs },
      },
    })
    const dbSkillBySlug = new Map(dbSkills.map((s) => [s.slug, s]))

    // 7. Parse self-reported knowledge if provided (without treating it as unquestioned truth)
    const selfReportNormalized = (selfReportedDescription ?? '').toLowerCase()

    // 8. Build detailed knowledge snapshot for each target skill
    for (const slug of targetSkillSlugs) {
      const dbSkill = dbSkillBySlug.get(slug)
      const skillName = dbSkill?.name ?? slug.replace(/-/g, ' ')
      const domain = dbSkill?.domain ?? 'General'

      const userState = skillStateBySlug.get(slug)
      const masteryRecord = masteryBySlug.get(slug)

      const evidence: string[] = []
      const understands: string[] = []
      const strugglesWith: string[] = []

      // Multi-dimensional capability variables
      let conceptualUnderstanding: number | null = null
      let practicalAbility: number | null = null
      let problemSolvingAbility: number | null = null

      let quizzesAttempted = 0
      let exercisesSolved = 0

      // Evaluate Quiz Evidence
      const skillQuizzes = quizAttempts.filter(
        (qa) => qa.quiz.skillSlug === slug || qa.quiz.title.toLowerCase().includes(slug),
      )
      quizzesAttempted = skillQuizzes.length
      if (skillQuizzes.length > 0) {
        const totalQuizScore = skillQuizzes.reduce((sum, q) => sum + q.scorePct, 0)
        const avgQuizScore = Math.round(totalQuizScore / skillQuizzes.length)
        conceptualUnderstanding = Math.min(1.0, Math.max(0.0, avgQuizScore / 100))
        evidence.push(
          `Quiz performance: ${String(avgQuizScore)}% across ${String(skillQuizzes.length)} attempt(s)`,
        )

        // Extract understands vs strugglesWith from answers breakdown
        for (const attempt of skillQuizzes) {
          const answers = Array.isArray(attempt.answers) ? attempt.answers : []
          for (const ans of answers) {
            if (typeof ans === 'object' && ans !== null && 'isCorrect' in ans && 'prompt' in ans) {
              const prompt = typeof ans.prompt === 'string' ? ans.prompt : null
              if (ans.isCorrect && prompt) {
                understands.push(prompt.slice(0, 80))
              } else if (!ans.isCorrect && prompt) {
                strugglesWith.push(prompt.slice(0, 80))
              }
            }
          }
        }
      }

      // Evaluate Exercise Evidence (Practical Ability)
      const skillExercises = exerciseAttempts.filter((ea) =>
        ea.exercise.title.toLowerCase().includes(slug.replace(/-/g, ' ')),
      )
      const solvedExercises = skillExercises.filter((ea) => ea.isSolved)
      exercisesSolved = solvedExercises.length
      if (skillExercises.length > 0) {
        practicalAbility = Number((solvedExercises.length / skillExercises.length).toFixed(2))
        problemSolvingAbility = solvedExercises.some((ea) => ea.hintLevel === 0) ? 0.75 : 0.5
        evidence.push(
          `Practice problems: ${String(solvedExercises.length)}/${String(skillExercises.length)} solved`,
        )
      }

      // Evaluate Analytics Mastery record
      if (masteryRecord) {
        if (masteryRecord.quizScore > 0 && conceptualUnderstanding === null) {
          conceptualUnderstanding = Number((masteryRecord.quizScore / 100).toFixed(2))
        }
        if (masteryRecord.flashcardScore > 0) {
          evidence.push(`Flashcard retention: ${String(Math.round(masteryRecord.flashcardScore))}%`)
        }
        if (masteryRecord.decayDays >= 14) {
          strugglesWith.push(
            `Retention decay: untouched for ${String(masteryRecord.decayDays)} days`,
          )
        }
      }

      // Check memories for specific mentions of this skill
      for (const strength of globalStrengths) {
        if (
          strength.toLowerCase().includes(slug) ||
          strength.toLowerCase().includes(skillName.toLowerCase())
        ) {
          understands.push(strength)
          evidence.push(`Learner memory: strength in ${skillName}`)
        }
      }
      for (const weakness of globalWeaknesses) {
        if (
          weakness.toLowerCase().includes(slug) ||
          weakness.toLowerCase().includes(skillName.toLowerCase())
        ) {
          strugglesWith.push(weakness)
          evidence.push(`Learner memory: weakness in ${skillName}`)
        }
      }

      // Check self-reported mentions
      if (selfReportNormalized.length > 0) {
        const words = slug.split('-').filter((w) => w.length > 3)
        const isMentioned = words.some((w) => selfReportNormalized.includes(w))
        if (isMentioned) {
          evidence.push('User self-reported prior knowledge (requires validation)')
          if (conceptualUnderstanding === null && (userState?.mastery ?? 0) === 0) {
            // Give an advisory conceptual indicator, without inflating verified mastery
            conceptualUnderstanding = 0.5
          }
        }
      }

      // Compute final composite mastery and state
      let mastery = 0.0
      let confidence = 0.5
      let state: SkillKnowledgeSnapshot['state'] = 'UNKNOWN'

      if (masteryRecord) {
        mastery = Number((masteryRecord.score / 100).toFixed(2))
      } else if (userState) {
        mastery = userState.mastery
        confidence = userState.confidence
        state = userState.status as SkillKnowledgeSnapshot['state']
      }

      // Determine state if not locked
      if (mastery >= 0.85) {
        state = 'MASTERED'
      } else if (mastery >= 0.7) {
        state = 'PROFICIENT'
      } else if (mastery >= 0.4) {
        state = 'DEVELOPING'
      } else if (mastery > 0 || (userState?.exposureCount ?? 0) > 0 || evidence.length > 0) {
        state = 'LEARNING'
      } else {
        state = 'UNKNOWN'
      }

      skillsMap.set(slug, {
        skillSlug: slug,
        skillName,
        domain,
        mastery,
        conceptualUnderstanding,
        practicalAbility,
        problemSolvingAbility,
        confidence: userState?.confidence ?? confidence,
        decayDays: masteryRecord?.decayDays,
        state,
        understands: Array.from(new Set(understands)).slice(0, 5),
        strugglesWith: Array.from(new Set(strugglesWith)).slice(0, 5),
        evidence: Array.from(new Set(evidence)),
        learningHistory: {
          exposureCount: userState?.exposureCount ?? 0,
          successCount: userState?.successCount ?? 0,
          failureCount: userState?.failureCount ?? 0,
          lastStudiedAt: userState?.lastStudiedAt ?? null,
          quizzesAttempted,
          exercisesSolved,
        },
      })
    }

    return {
      userId,
      skills: skillsMap,
      globalStrengths,
      globalWeaknesses,
      globalMisconceptions,
      selfReportedBackground: selfReportedDescription,
    }
  }
}
