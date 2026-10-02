import { Injectable, Logger, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../../infra/prisma/prisma.service'
import { SkillMasteryLevel } from '../../../generated/prisma'

export interface MasteryCalculationResult {
  score: number
  level: SkillMasteryLevel
  contentScore: number
  quizScore: number
  flashcardScore: number
  recencyScore: number
  decayDays: number
}

@Injectable()
export class SkillMasteryService {
  private readonly logger = new Logger(SkillMasteryService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Computes the Step 10.1 weighted-evidence mastery score (0–100).
   * Weights:
   *   - Content completed: 20%
   *   - Quiz accuracy: 40%
   *   - Flashcard retention: 25%
   *   - Recency of practice (with ~2%/week decay): 15%
   */
  public computeMastery(
    contentScore: number,
    quizScore: number,
    flashcardScore: number,
    lastPracticedAt: Date | null,
    now: Date = new Date(),
  ): MasteryCalculationResult {
    const cScore = Math.max(0, Math.min(100, contentScore))
    const qScore = Math.max(0, Math.min(100, quizScore))
    const fScore = Math.max(0, Math.min(100, flashcardScore))

    let decayDays = 0
    let recencyScore = 100

    if (lastPracticedAt) {
      const diffMs = now.getTime() - new Date(lastPracticedAt).getTime()
      decayDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
      // ~2% decay per week (7 days) without practice
      const weeksWithoutPractice = decayDays / 7
      const decayPercent = weeksWithoutPractice * 2
      recencyScore = Math.max(0, Math.min(100, Math.round(100 - decayPercent)))
    } else {
      // If never practiced, recency has no positive foundation
      recencyScore = 0
    }

    const rawScore = 0.2 * cScore + 0.4 * qScore + 0.25 * fScore + 0.15 * recencyScore
    const score = Math.max(0, Math.min(100, Math.round(rawScore)))

    const level = this.scoreToLevel(score)

    return {
      score,
      level,
      contentScore: cScore,
      quizScore: qScore,
      flashcardScore: fScore,
      recencyScore,
      decayDays,
    }
  }

  /**
   * Maps 0–100 score to defined proficiency level:
   *   - 0: NOT_STARTED
   *   - 1–40: LEARNING
   *   - 41–70: FAMILIAR
   *   - 71–90: PROFICIENT
   *   - 91–100: MASTERED
   */
  public scoreToLevel(score: number): SkillMasteryLevel {
    if (score <= 0) return SkillMasteryLevel.NOT_STARTED
    if (score <= 40) return SkillMasteryLevel.LEARNING
    if (score <= 70) return SkillMasteryLevel.FAMILIAR
    if (score <= 90) return SkillMasteryLevel.PROFICIENT
    return SkillMasteryLevel.MASTERED
  }

  /**
   * Records evidence (content completion, quiz, flashcard review) and updates mastery.
   */
  public async recordEvidence(
    userId: string,
    skillSlugOrId: string,
    evidence: {
      contentScore?: number | undefined
      quizScore?: number | undefined
      flashcardScore?: number | undefined
      trigger?: string | undefined
    },
  ) {
    // Resolve skill by id or slug
    const skill = await this.prisma.skill.findFirst({
      where: {
        OR: [{ id: skillSlugOrId }, { slug: skillSlugOrId }],
      },
    })

    if (!skill) {
      throw new NotFoundException(`Skill '${skillSlugOrId}' not found`)
    }

    const existing = await this.prisma.skillMastery.findUnique({
      where: {
        userId_skillId: {
          userId,
          skillId: skill.id,
        },
      },
    })

    const now = new Date()
    const contentScore = evidence.contentScore ?? existing?.contentScore ?? 0
    const quizScore = evidence.quizScore ?? existing?.quizScore ?? 0
    const flashcardScore = evidence.flashcardScore ?? existing?.flashcardScore ?? 0

    const calculation = this.computeMastery(contentScore, quizScore, flashcardScore, now, now)

    const updated = await this.prisma.skillMastery.upsert({
      where: {
        userId_skillId: {
          userId,
          skillId: skill.id,
        },
      },
      create: {
        userId,
        skillId: skill.id,
        score: calculation.score,
        level: calculation.level,
        contentScore: calculation.contentScore,
        quizScore: calculation.quizScore,
        flashcardScore: calculation.flashcardScore,
        recencyScore: calculation.recencyScore,
        lastPracticedAt: now,
        decayDays: 0,
      },
      update: {
        score: calculation.score,
        level: calculation.level,
        contentScore: calculation.contentScore,
        quizScore: calculation.quizScore,
        flashcardScore: calculation.flashcardScore,
        recencyScore: calculation.recencyScore,
        lastPracticedAt: now,
        decayDays: 0,
      },
    })

    // Record append-only history snapshot (Step 15.3 / 10.1)
    await this.prisma.masterySnapshot.create({
      data: {
        userId,
        skillId: skill.id,
        score: calculation.score,
        trigger: evidence.trigger ?? 'evidence',
        at: now,
      },
    })

    // Keep Slice 5 UserSkillState synchronized if it exists
    await this.prisma.userSkillState
      .upsert({
        where: {
          userId_skillId: {
            userId,
            skillId: skill.id,
          },
        },
        create: {
          userId,
          skillId: skill.id,
          mastery: calculation.score / 100,
          confidence: Math.min(1.0, calculation.quizScore / 100 || 0.5),
          lastStudiedAt: now,
        },
        update: {
          mastery: calculation.score / 100,
          confidence: Math.min(1.0, calculation.quizScore / 100 || 0.5),
          lastStudiedAt: now,
        },
      })
      .catch((err) => {
        this.logger.warn(`Failed to sync UserSkillState: ${err.message}`)
      })

    return {
      mastery: updated,
      skill: {
        id: skill.id,
        slug: skill.slug,
        name: skill.name,
      },
    }
  }

  /**
   * Retrieves all skill masteries for a user, evaluating current recency decay.
   */
  public async getUserMasteries(userId: string) {
    const masteries = await this.prisma.skillMastery.findMany({
      where: { userId },
      include: {
        skill: {
          select: {
            id: true,
            slug: true,
            name: true,
            domain: true,
            subject: true,
            difficulty: true,
          },
        },
      },
      orderBy: { score: 'desc' },
    })

    const now = new Date()
    return masteries.map((m) => {
      const calc = this.computeMastery(
        m.contentScore,
        m.quizScore,
        m.flashcardScore,
        m.lastPracticedAt,
        now,
      )
      return {
        id: m.id,
        skillId: m.skillId,
        skillSlug: m.skill.slug,
        skillName: m.skill.name,
        domain: m.skill.domain,
        subject: m.skill.subject,
        difficulty: m.skill.difficulty,
        score: calc.score,
        level: calc.level,
        contentScore: m.contentScore,
        quizScore: m.quizScore,
        flashcardScore: m.flashcardScore,
        recencyScore: calc.recencyScore,
        decayDays: calc.decayDays,
        lastPracticedAt: m.lastPracticedAt,
      }
    })
  }

  /**
   * Step 10.2: Weak topics ranked list with a one-click "practise this"
   * Filters for skills that have been started but have score < 70, or significant decay (decayDays >= 14).
   */
  public async getWeakTopics(userId: string, limit = 5) {
    const all = await this.getUserMasteries(userId)

    const weak = all
      .filter(
        (m) => m.level !== SkillMasteryLevel.NOT_STARTED && (m.score < 70 || m.decayDays >= 14),
      )
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)

    return weak.map((item) => ({
      ...item,
      recommendation:
        item.decayDays >= 14
          ? `Retention fading (${item.decayDays} days untouched). Review flashcards or practice quiz.`
          : item.quizScore < 50
            ? `Quiz accuracy is low (${item.quizScore}%). Revisit core concepts.`
            : `Familiar level (${item.score}%). Practice to achieve proficiency.`,
    }))
  }

  /**
   * Step 10.2: Retention forecast curve of what is fading.
   * Projects average mastery retention over 0, 7, 14, 28, 60 days.
   */
  public async getRetentionCurve(userId: string) {
    const masteries = await this.getUserMasteries(userId)
    if (masteries.length === 0) {
      return [
        { day: 0, retention: 100 },
        { day: 7, retention: 98 },
        { day: 14, retention: 96 },
        { day: 30, retention: 91 },
        { day: 60, retention: 83 },
      ]
    }

    const intervals = [0, 7, 14, 21, 30, 60]
    return intervals.map((dayOffset) => {
      const simulatedDate = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000)
      const avgScore =
        masteries.reduce((acc, m) => {
          const calc = this.computeMastery(
            m.contentScore,
            m.quizScore,
            m.flashcardScore,
            m.lastPracticedAt,
            simulatedDate,
          )
          return acc + calc.score
        }, 0) / masteries.length

      return {
        day: dayOffset,
        retention: Math.round(avgScore),
      }
    })
  }
}
