import { Inject, Injectable, Logger } from '@nestjs/common'

import { SkillMasteryLevel } from '../../../generated/prisma'
import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface MasteryCalculationResult {
  score: number
  level: SkillMasteryLevel
  contentScore: number
  quizScore: number
  flashcardScore: number
  recencyScore: number
  decayDays: number
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(val: string): boolean {
  return UUID_REGEX.test(val)
}

@Injectable()
export class SkillMasteryService {
  private readonly logger = new Logger(SkillMasteryService.name)

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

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
    const isId = isUuid(skillSlugOrId)
    let skill = await this.prisma.skill.findFirst({
      where: isId ? { id: skillSlugOrId } : { slug: skillSlugOrId },
    })

    if (!skill) {
      const formattedName = skillSlugOrId
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
      skill = await this.prisma.skill.create({
        data: {
          slug: skillSlugOrId,
          name: formattedName,
          description: `Core competency for ${formattedName}`,
          domain: 'Engineering',
          subject: 'General',
          difficulty: 3,
        },
      })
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
      .catch((err: unknown) => {
        this.logger.warn(
          `Failed to sync UserSkillState: ${err instanceof Error ? err.message : String(err)}`,
        )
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
   * Formats a human-readable skill name from slug and contextual title.
   */
  private formatSkillTitle(slug: string, fallbackTitle?: string): string {
    if (fallbackTitle && fallbackTitle.trim().length > 3) {
      const clean = fallbackTitle
        .replace(/^(Phase|Module|Week)\s+\d+\s*[-:]\s*/i, '')
        .replace(
          /^(Watch|Read|Core Study Notes|Hands-on Practice|Mastery Check|Targeted Gap Remediation):\s*/i,
          '',
        )
        .trim()
      if (clean.length > 2) return clean
    }
    return slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  }

  /**
   * Synchronizes all live skills from the user's active goals and enrolled roadmaps,
   * calculating true progress from database records and purging orphan mock skills.
   */
  public async ensureUserCourseSkills(userId: string): Promise<void> {
    // 1. Fetch user's enrolled roadmaps and modules/items
    const roadmaps = await this.prisma.roadmap.findMany({
      where: { userId },
      include: {
        modules: {
          include: {
            items: true,
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    })

    // 2. Fetch user's goals
    const goals = await this.prisma.goal.findMany({
      where: { userId },
    })

    // 3. Fetch completed progress records
    const completedRecords = await this.prisma.progressRecord.findMany({
      where: { userId, status: 'COMPLETED' },
    })
    const completedItemIds = new Set(completedRecords.map((r) => r.learningItemId))

    // 4. Map of course skills: slug -> metadata & stats
    const skillMap = new Map<
      string,
      {
        slug: string
        name: string
        domain: string
        subject: string
        totalItems: number
        completedItems: number
        lastStudiedAt: Date | null
      }
    >()

    for (const r of roadmaps) {
      const cleanedTitle = r.title.replace(/^Personalized:\s*/i, '').trim()
      const courseDomain =
        r.domain && r.domain.length > 0
          ? r.domain
          : cleanedTitle.length > 0
            ? cleanedTitle
            : 'Engineering'

      for (const m of r.modules) {
        for (const item of m.items) {
          const rawSlug = (item.skillSlug || m.skillSlug || r.targetSkillSlug || '')
            .trim()
            .toLowerCase()
          if (!rawSlug) continue

          const existing = skillMap.get(rawSlug)
          const isItemDone = item.isCompleted || completedItemIds.has(item.id)

          if (!existing) {
            const name = this.formatSkillTitle(rawSlug, item.title || m.title)
            skillMap.set(rawSlug, {
              slug: rawSlug,
              name,
              domain: courseDomain,
              subject: 'Core',
              totalItems: 1,
              completedItems: isItemDone ? 1 : 0,
              lastStudiedAt: isItemDone ? item.updatedAt : null,
            })
          } else {
            existing.totalItems++
            if (isItemDone) {
              existing.completedItems++
              existing.lastStudiedAt = item.updatedAt
            }
          }
        }
      }
    }

    // Also include explicit goal knownSkills if any
    for (const g of goals) {
      if (Array.isArray(g.knownSkills)) {
        for (const ks of g.knownSkills) {
          if (typeof ks === 'string' && ks.trim().length > 0) {
            const slug = ks
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
            if (slug && !skillMap.has(slug)) {
              skillMap.set(slug, {
                slug,
                name: ks.trim(),
                domain: g.title || 'Foundations',
                subject: 'Core',
                totalItems: 1,
                completedItems: 1,
                lastStudiedAt: g.createdAt,
              })
            }
          }
        }
      }
    }

    const validSlugs = Array.from(skillMap.keys())

    // 5. Purge orphan mock skills that are NOT in the user's active goals or roadmaps
    if (validSlugs.length > 0) {
      const orphanMasteries = await this.prisma.skillMastery.findMany({
        where: {
          userId,
          skill: {
            slug: { notIn: validSlugs },
          },
        },
        select: { skillId: true },
      })

      if (orphanMasteries.length > 0) {
        const orphanSkillIds = orphanMasteries.map((m) => m.skillId)
        await this.prisma.skillMastery
          .deleteMany({
            where: { userId, skillId: { in: orphanSkillIds } },
          })
          .catch(() => null)
        await this.prisma.userSkillState
          .deleteMany({
            where: { userId, skillId: { in: orphanSkillIds } },
          })
          .catch(() => null)
        await this.prisma.masterySnapshot
          .deleteMany({
            where: { userId, skillId: { in: orphanSkillIds } },
          })
          .catch(() => null)
      }
    }

    // 6. Ensure canonical Skills exist and synchronize SkillMastery + UserSkillState
    for (const entry of skillMap.values()) {
      let dbSkill = await this.prisma.skill.findUnique({
        where: { slug: entry.slug },
      })

      if (!dbSkill) {
        dbSkill = await this.prisma.skill
          .create({
            data: {
              slug: entry.slug,
              name: entry.name,
              domain: entry.domain,
              subject: entry.subject,
              description: `Core competency for ${entry.name}`,
              difficulty: 2,
              estimatedMinutes: 30,
            },
          })
          .catch(() => null)

        dbSkill ??= await this.prisma.skill.findUnique({
          where: { slug: entry.slug },
        })
      }

      if (!dbSkill) continue

      // Compute content score from completed learning items
      const contentScore =
        entry.totalItems > 0 ? Math.round((entry.completedItems / entry.totalItems) * 100) : 0

      // Existing mastery check to preserve any existing quiz/flashcard records
      const existing = await this.prisma.skillMastery.findUnique({
        where: {
          userId_skillId: {
            userId,
            skillId: dbSkill.id,
          },
        },
      })

      // Compute quiz accuracy if quizzes were taken for this skill
      const quizAttempts = await this.prisma.quizAttempt
        .findMany({
          where: {
            userId,
            quiz: { skillSlug: entry.slug },
          },
        })
        .catch(() => [])

      let quizScore = 0
      if (quizAttempts.length > 0) {
        quizScore = Math.round(
          quizAttempts.reduce((acc, q) => acc + q.scorePct, 0) / quizAttempts.length,
        )
      } else if (existing?.quizScore) {
        quizScore = existing.quizScore
      }

      const flashcardScore = existing?.flashcardScore ?? 0
      const lastPracticed = entry.lastStudiedAt ?? existing?.lastPracticedAt ?? null

      const calc = this.computeMastery(contentScore, quizScore, flashcardScore, lastPracticed)

      // Skip database update if no values changed
      if (
        existing &&
        existing.contentScore === calc.contentScore &&
        existing.score === calc.score &&
        existing.quizScore === calc.quizScore &&
        existing.level === calc.level
      ) {
        continue
      }

      await this.prisma.skillMastery
        .upsert({
          where: {
            userId_skillId: {
              userId,
              skillId: dbSkill.id,
            },
          },
          create: {
            userId,
            skillId: dbSkill.id,
            score: calc.score,
            level: calc.level,
            contentScore: calc.contentScore,
            quizScore: calc.quizScore,
            flashcardScore,
            recencyScore: calc.recencyScore,
            lastPracticedAt: lastPracticed,
            decayDays: calc.decayDays,
          },
          update: {
            score: calc.score,
            level: calc.level,
            contentScore: calc.contentScore,
            quizScore: calc.quizScore,
            flashcardScore,
            recencyScore: calc.recencyScore,
            decayDays: calc.decayDays,
            lastPracticedAt: lastPracticed,
          },
        })
        .catch(() => null)

      // Synchronize UserSkillState
      await this.prisma.userSkillState
        .upsert({
          where: {
            userId_skillId: {
              userId,
              skillId: dbSkill.id,
            },
          },
          create: {
            userId,
            skillId: dbSkill.id,
            mastery: calc.score / 100,
            confidence: 0.7,
            exposureCount: entry.completedItems,
            successCount: entry.completedItems,
            failureCount: 0,
            status:
              calc.level === 'MASTERED'
                ? 'MASTERED'
                : calc.level === 'PROFICIENT'
                  ? 'PROFICIENT'
                  : calc.score > 0
                    ? 'LEARNING'
                    : 'AVAILABLE',
            lastStudiedAt: lastPracticed,
          },
          update: {
            mastery: calc.score / 100,
            exposureCount: entry.completedItems,
            status:
              calc.level === 'MASTERED'
                ? 'MASTERED'
                : calc.level === 'PROFICIENT'
                  ? 'PROFICIENT'
                  : calc.score > 0
                    ? 'LEARNING'
                    : 'AVAILABLE',
            lastStudiedAt: lastPracticed,
          },
        })
        .catch(() => null)
    }
  }

  /**
   * Retrieves all live skill masteries for a user, evaluating current recency decay.
   */
  public async getUserMasteries(userId: string) {
    // 1. Synchronize real live skills from enrolled roadmaps/goals & purge mock orphans
    await this.ensureUserCourseSkills(userId).catch((err: unknown) => {
      this.logger.warn(
        `Could not sync course skills: ${err instanceof Error ? err.message : String(err)}`,
      )
    })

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
      orderBy: [{ score: 'desc' }, { updatedAt: 'desc' }],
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

    let weak = all
      .filter(
        (m) => m.level !== SkillMasteryLevel.NOT_STARTED && (m.score < 70 || m.decayDays >= 14),
      )
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)

    // If learner is starting out and has no assessed weak topics yet, show their first active course competencies
    if (weak.length === 0 && all.length > 0) {
      weak = all.slice(0, limit)
    }

    return weak.map((item) => ({
      ...item,
      recommendation:
        item.decayDays >= 14
          ? `Retention fading (${String(item.decayDays)} days untouched). Review flashcards or practice quiz.`
          : item.quizScore < 50 && item.quizScore > 0
            ? `Quiz accuracy is low (${String(item.quizScore)}%). Revisit core concepts.`
            : item.score === 0
              ? `Target competency in your enrolled course track. Start lesson.`
              : `Familiar level (${String(item.score)}%). Practice to achieve proficiency.`,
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
