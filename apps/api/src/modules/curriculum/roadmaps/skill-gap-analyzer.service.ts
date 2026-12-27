import { Injectable } from '@nestjs/common'

import type { LearnerKnowledgeModel, SkillKnowledgeSnapshot } from './learner-model.service'

export interface SkillGapItem {
  slug: string
  name: string
  description: string
  difficulty: number
  domain: string
  mastery: number
  category: 'MASTERED' | 'DEVELOPING' | 'WEAK' | 'MISSING'
  priority: 'HIGH' | 'MEDIUM' | 'FOUNDATIONAL' | 'REVISION'
  isSkipped: boolean
  skipReason?: string
  allocatedHours: number
  prerequisites: string[]
  dependents: string[]
  evidenceCount: number
  subskills: string[]
  isRemediation?: boolean
  conceptualUnderstanding?: number | null
  practicalAbility?: number | null
  understands?: string[]
  strugglesWith?: string[]
  decayDays?: number | undefined
}

export interface SkillGapAnalysisResult {
  totalHoursBudget: number
  durationWeeks: number
  hoursPerWeek: number
  targetModuleCount: number
  masteredSkills: SkillGapItem[]
  developingSkills: SkillGapItem[]
  weakSkills: SkillGapItem[]
  missingSkills: SkillGapItem[]
  skippedTopics: {
    skillSlug: string
    skillName: string
    mastery: number
    reason: string
    savedHours?: number
  }[]
  scheduledSkillsInDagOrder: SkillGapItem[]
}

@Injectable()
export class SkillGapAnalyzerService {
  // Centralized configurable mastery thresholds
  public static readonly MASTERED_THRESHOLD = 0.8
  public static readonly DEVELOPING_THRESHOLD = 0.4
  public static readonly WEAK_THRESHOLD = 0.4

  /**
   * Categorizes a skill gap based on mastery, learner state, and empirical evidence.
   * Ensures that unstudied/unknown skills with 0 evidence are categorized as MISSING, not WEAK.
   *
   * Correct behavior:
   * - NO EVIDENCE: state = UNKNOWN, evidenceCount = 0, mastery = 0 -> category = MISSING (isRemediation = false)
   * - ACTUAL EVIDENCE + LOW MASTERY: attempted/tested with low score -> category = WEAK (isRemediation = true)
   * - ACTUAL EVIDENCE + MEDIUM MASTERY: >= DEVELOPING_THRESHOLD -> category = DEVELOPING (isRemediation = false)
   * - HIGH MASTERY: >= MASTERED_THRESHOLD -> category = MASTERED (isSkipped = true)
   */
  public categorizeGap(
    mastery: number,
    learnerState?: SkillKnowledgeSnapshot,
    evidenceCount?: number,
  ): SkillGapItem['category'] {
    // 1. HIGH MASTERY: Sufficient competence demonstrated (>= 80%)
    if (mastery >= SkillGapAnalyzerService.MASTERED_THRESHOLD) {
      return 'MASTERED'
    }

    // 2. ACTUAL EVIDENCE + MEDIUM MASTERY: (>= 40% and < 80%)
    if (mastery >= SkillGapAnalyzerService.DEVELOPING_THRESHOLD) {
      return 'DEVELOPING'
    }

    // 3. Check for ACTUAL empirical evidence or learning attempts
    const evCount = evidenceCount ?? learnerState?.evidence.length ?? 0
    const state = learnerState?.state

    const historyAttempts =
      (learnerState?.learningHistory.exposureCount ?? 0) +
      (learnerState?.learningHistory.quizzesAttempted ?? 0) +
      (learnerState?.learningHistory.exercisesSolved ?? 0) +
      (learnerState?.learningHistory.failureCount ?? 0)

    const hasActualEvidence =
      evCount > 0 ||
      historyAttempts > 0 ||
      (learnerState?.strugglesWith.length ?? 0) > 0 ||
      (learnerState?.understands.length ?? 0) > 0 ||
      (state !== undefined && state !== 'UNKNOWN') ||
      mastery > 0

    // 4. ACTUAL EVIDENCE + LOW MASTERY: Studied/attempted with evidence but low mastery (< 40%)
    if (hasActualEvidence) {
      return 'WEAK'
    }

    // 5. NO EVIDENCE: state is UNKNOWN / undefined, 0 evidence, 0 history attempts -> MISSING
    return 'MISSING'
  }

  /**
   * Deterministically analyzes the skill gap between the required goal skills and learner's knowledge model.
   * Enforces prerequisite ordering, calculates time budgets, and segregates mastered from active skills.
   */
  analyzeGaps(
    requiredSkills: {
      slug: string
      name: string
      description: string
      domain?: string
      difficulty?: number
      estimatedMinutes?: number
      learningObjectives?: string[]
    }[],
    relationships: { sourceSlug: string; targetSlug: string; type?: string }[],
    learnerModel: LearnerKnowledgeModel,
    durationWeeks: number,
    hoursPerWeek: number,
  ): SkillGapAnalysisResult {
    const totalHoursBudget = Math.max(5, durationWeeks * hoursPerWeek)

    // Build prerequisite map
    const prereqsBySlug = new Map<string, string[]>()
    const dependentsBySlug = new Map<string, string[]>()

    for (const s of requiredSkills) {
      prereqsBySlug.set(s.slug, [])
      dependentsBySlug.set(s.slug, [])
    }

    for (const r of relationships) {
      const prereqs = prereqsBySlug.get(r.targetSlug)
      if (prereqs) {
        prereqs.push(r.sourceSlug)
      }
      const deps = dependentsBySlug.get(r.sourceSlug)
      if (deps) {
        deps.push(r.targetSlug)
      }
    }

    const masteredSkills: SkillGapItem[] = []
    const developingSkills: SkillGapItem[] = []
    const weakSkills: SkillGapItem[] = []
    const missingSkills: SkillGapItem[] = []
    const skippedTopics: SkillGapAnalysisResult['skippedTopics'] = []

    const allGapItems: SkillGapItem[] = []

    for (const skill of requiredSkills) {
      const learnerState: SkillKnowledgeSnapshot | undefined = learnerModel.skills.get(skill.slug)
      const mastery = learnerState?.mastery ?? 0.0
      const evidenceCount = learnerState?.evidence.length ?? 0
      const prerequisites = prereqsBySlug.get(skill.slug) ?? []
      const dependents = dependentsBySlug.get(skill.slug) ?? []
      const difficulty = skill.difficulty ?? 2

      let category: SkillGapItem['category'] = 'MISSING'
      let priority: SkillGapItem['priority'] = 'MEDIUM'
      let isSkipped = false
      let skipReason: string | undefined = undefined

      const savedHours = Number(((difficulty * 2.0 + 4) * (hoursPerWeek / 10)).toFixed(1))

      category = this.categorizeGap(mastery, learnerState, evidenceCount)

      if (category === 'MASTERED') {
        isSkipped = true
        skipReason = `${skill.name} was skipped because the learner has demonstrated sufficient mastery (${String(Math.round(mastery * 100))}%).`
        skippedTopics.push({
          skillSlug: skill.slug,
          skillName: skill.name,
          mastery,
          reason: skipReason,
          savedHours,
        })
      } else if (category === 'DEVELOPING') {
        priority = dependents.length > 0 ? 'HIGH' : 'MEDIUM'
      } else if (category === 'WEAK') {
        // Weak skills with dependent downstream skills get highest priority
        priority = dependents.length > 0 ? 'HIGH' : 'REVISION'
      } else {
        // MISSING: no evidence or untouched skill
        priority = prerequisites.length === 0 ? 'FOUNDATIONAL' : 'MEDIUM'
      }

      // Base hours: scaled by difficulty and gap
      const baseMinutes = skill.estimatedMinutes ?? difficulty * 30
      let hourMultiplier = 1.0
      if (category === 'MASTERED') hourMultiplier = 0.0
      else if (category === 'DEVELOPING') hourMultiplier = 0.75
      else if (category === 'WEAK') hourMultiplier = 1.35
      else hourMultiplier = 1.0

      const estimatedSkillHours = Number(((baseMinutes / 60) * hourMultiplier).toFixed(1))

      // Controlled Subskill Decomposition: 3 to 5 concrete pedagogical subskills
      const rawObjectives = skill.learningObjectives
      const subskills: string[] =
        rawObjectives && rawObjectives.length > 0
          ? rawObjectives.map((obj) =>
              obj
                .replace(
                  /^(?:Master|Understand|Learn|Apply|Develop|Acquire)\s+(?:theoretical and practical capabilities for|the principles of|the fundamentals of|core concepts of)?\s*/i,
                  '',
                )
                .trim(),
            )
          : [
              `${skill.name} Foundations & Mental Models`,
              `${skill.name} Syntax, Primitives & Architecture`,
              `${skill.name} Practical Hands-On Implementation`,
              `${skill.name} Testing, Debugging & Verification`,
            ]

      const gapItem: SkillGapItem = {
        slug: skill.slug,
        name: skill.name,
        description: skill.description,
        difficulty,
        domain: skill.domain ?? 'General',
        mastery,
        category,
        priority,
        isSkipped,
        ...(skipReason ? { skipReason } : {}),
        allocatedHours: estimatedSkillHours,
        prerequisites,
        dependents,
        evidenceCount,
        subskills,
        isRemediation: category === 'WEAK',
        conceptualUnderstanding: learnerState?.conceptualUnderstanding ?? null,
        practicalAbility: learnerState?.practicalAbility ?? null,
        understands: learnerState?.understands ?? [],
        strugglesWith: learnerState?.strugglesWith ?? [],
        decayDays: learnerState?.decayDays,
      }

      allGapItems.push(gapItem)

      if (category === 'MASTERED') masteredSkills.push(gapItem)
      else if (category === 'DEVELOPING') developingSkills.push(gapItem)
      else if (category === 'WEAK') weakSkills.push(gapItem)
      else missingSkills.push(gapItem)
    }

    // Topological Sort on the Active (unskipped) Skills
    const activeSkills = allGapItems.filter((i) => !i.isSkipped)
    const activeSlugs = new Set(activeSkills.map((i) => i.slug))

    // In-degree calculation respecting only active prerequisite dependencies
    const inDegree = new Map<string, number>()
    const activeDependents = new Map<string, string[]>()

    for (const item of activeSkills) {
      inDegree.set(item.slug, 0)
      activeDependents.set(item.slug, [])
    }

    for (const item of activeSkills) {
      for (const pre of item.prerequisites) {
        if (activeSlugs.has(pre)) {
          inDegree.set(item.slug, (inDegree.get(item.slug) ?? 0) + 1)
          activeDependents.get(pre)?.push(item.slug)
        }
      }
    }

    // Kahn's algorithm for topological ordering
    const queue: SkillGapItem[] = []
    for (const item of activeSkills) {
      if ((inDegree.get(item.slug) ?? 0) === 0) {
        queue.push(item)
      }
    }

    // Sort queue by priority first, then difficulty
    const priorityWeight: Record<SkillGapItem['priority'], number> = {
      FOUNDATIONAL: 4,
      HIGH: 3,
      MEDIUM: 2,
      REVISION: 1,
    }
    queue.sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority])

    const scheduledSkillsInDagOrder: SkillGapItem[] = []
    const visited = new Set<string>()

    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) break
      if (visited.has(current.slug)) continue
      visited.add(current.slug)
      scheduledSkillsInDagOrder.push(current)

      const deps = activeDependents.get(current.slug) ?? []
      for (const depSlug of deps) {
        const currentInDegree = (inDegree.get(depSlug) ?? 1) - 1
        inDegree.set(depSlug, currentInDegree)
        if (currentInDegree === 0) {
          const depItem = activeSkills.find((s) => s.slug === depSlug)
          if (depItem && !visited.has(depSlug)) {
            queue.push(depItem)
          }
        }
      }
    }

    // Add any remaining active skills in case of edge anomalies
    for (const item of activeSkills) {
      if (!visited.has(item.slug)) {
        scheduledSkillsInDagOrder.push(item)
      }
    }

    // Dynamic Target Module Count: Calibrated for pedagogical depth
    const activeCount = scheduledSkillsInDagOrder.length
    const targetModuleCount = Math.max(
      3,
      Math.min(
        16,
        totalHoursBudget >= 120
          ? Math.min(Math.max(10, Math.ceil(activeCount * 0.85)), 14)
          : totalHoursBudget >= 80
            ? Math.min(Math.max(7, Math.ceil(activeCount * 0.75)), 10)
            : totalHoursBudget >= 40
              ? Math.min(Math.max(5, Math.ceil(activeCount * 0.65)), 7)
              : Math.min(Math.max(3, activeCount), 5),
      ),
    )

    // Proportional Time Budget Allocation:
    // Scale each active skill's allocated hours so that their sum equals totalHoursBudget (±1%)
    // Weight each skill by difficulty and learning gap category (Weak gets 1.35x, Developing gets 0.75x)
    if (scheduledSkillsInDagOrder.length > 0) {
      const weights = scheduledSkillsInDagOrder.map((s) => {
        const mult = s.category === 'WEAK' ? 1.35 : s.category === 'DEVELOPING' ? 0.75 : 1.0
        return Math.max(1, s.difficulty) * mult
      })
      const totalWeight = weights.reduce((sum, w) => sum + w, 0)
      if (totalWeight > 0) {
        scheduledSkillsInDagOrder.forEach((item, idx) => {
          const share = ((weights[idx] ?? 0) / totalWeight) * totalHoursBudget
          item.allocatedHours = Math.max(0.5, Number(share.toFixed(1)))
        })
      }
    }

    return {
      totalHoursBudget,
      durationWeeks,
      hoursPerWeek,
      targetModuleCount,
      masteredSkills,
      developingSkills,
      weakSkills,
      missingSkills,
      skippedTopics,
      scheduledSkillsInDagOrder,
    }
  }
}
