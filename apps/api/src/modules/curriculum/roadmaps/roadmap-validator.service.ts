import { Inject, Injectable, Logger } from '@nestjs/common'

import { PlannerAgentService } from './planner-agent.service'

import type { PlannerOutput } from './planner-agent.service'
import type { SkillGapAnalysisResult } from './skill-gap-analyzer.service'

export interface ValidationResult {
  isValid: boolean
  repairedRoadmap: PlannerOutput
  warnings: string[]
}

@Injectable()
export class RoadmapValidatorService {
  private readonly logger = new Logger(RoadmapValidatorService.name)

  constructor(@Inject(PlannerAgentService) private readonly plannerAgent: PlannerAgentService) {}

  /**
   * Deterministically validates the Planner Agent output against the skill DAG, time budget,
   * prerequisite constraints, duplicate detection, under-granularity, and exclusion of mastered skills.
   * Repairs deviations safely.
   */
  validateAndRepair(
    candidate: PlannerOutput,
    gapAnalysis: SkillGapAnalysisResult,
    goal: string,
  ): ValidationResult {
    const warnings: string[] = []
    let roadmap = { ...candidate }

    // 0. Under-Granularity Detection & Deterministic Fallback
    const budget = gapAnalysis.totalHoursBudget
    const activeSkillCount = gapAnalysis.scheduledSkillsInDagOrder.length
    const targetModuleCount = gapAnalysis.targetModuleCount || 6
    const minAcceptableModules = Math.min(
      activeSkillCount,
      budget >= 80 ? Math.min(8, targetModuleCount) : budget >= 40 ? 5 : 3,
    )

    if (activeSkillCount > 3 && roadmap.modules.length < minAcceptableModules) {
      warnings.push(
        `Under-granularity detected: Candidate produced only ${String(roadmap.modules.length)} modules for a ${String(budget)}h budget (expected at least ${String(minAcceptableModules)}). Rebuilding with deep curriculum decomposition.`,
      )
      roadmap = this.plannerAgent.createDeterministicFallbackRoadmap(
        goal,
        gapAnalysis.durationWeeks,
        gapAnalysis.totalHoursBudget,
        gapAnalysis,
      )
    }

    // 1. Validate & Enforce Mastered Topic Exclusion
    const skippedSlugSet = new Set(gapAnalysis.skippedTopics.map((st) => st.skillSlug))
    roadmap.modules = roadmap.modules.map((mod) => ({
      ...mod,
      topics: mod.topics.filter((topic) => {
        if (skippedSlugSet.has(topic.skillSlug)) {
          warnings.push(
            `Removed duplicate mastered skill "${topic.skillSlug}" from module "${mod.title}".`,
          )
          return false
        }
        return true
      }),
    }))

    // Filter out any modules that became completely empty
    roadmap.modules = roadmap.modules.filter((mod) => mod.topics.length > 0)

    // 2. Duplicate / Near-Duplicate Module Detection
    const seenModuleTitles = new Set<string>()
    const deduplicatedModules: typeof roadmap.modules = []

    for (const mod of roadmap.modules) {
      // Normalize title by removing common filler words and non-alphanumeric chars
      const normalized = mod.title
        .toLowerCase()
        .replace(/^(phase\s*\d+[:\-—]?\s*)/i, '')
        .replace(
          /\b(module|intro|introduction|foundations|fundamentals|core|basics|part\s*\d+)\b/gi,
          '',
        )
        .replace(/[^a-z0-9]/g, '')
        .trim()

      if (normalized.length > 3 && seenModuleTitles.has(normalized)) {
        warnings.push(
          `Detected duplicate module title "${mod.title}". Merging topics into previous module.`,
        )
        const existing = deduplicatedModules[deduplicatedModules.length - 1]
        if (existing) {
          existing.topics.push(...mod.topics)
          existing.estimatedHours = Number(
            (existing.estimatedHours + mod.estimatedHours).toFixed(1),
          )
        }
      } else {
        if (normalized.length > 3) {
          seenModuleTitles.add(normalized)
        }
        deduplicatedModules.push(mod)
      }
    }
    roadmap.modules = deduplicatedModules

    // 3. Validate Coverage: Ensure all active skills from DAG are present
    const presentSlugs = new Set<string>()
    for (const mod of roadmap.modules) {
      for (const t of mod.topics) {
        presentSlugs.add(t.skillSlug)
      }
    }

    const missingFromPlan = gapAnalysis.scheduledSkillsInDagOrder.filter(
      (s) => !presentSlugs.has(s.slug),
    )

    if (missingFromPlan.length > 0) {
      warnings.push(
        `LLM omitted ${String(missingFromPlan.length)} active skills. Reinserting into modules.`,
      )
      // Append missing skills to the most relevant or last module
      const targetMod = roadmap.modules[roadmap.modules.length - 1]
      if (targetMod) {
        for (const m of missingFromPlan) {
          targetMod.topics.push({
            title: m.name,
            skillSlug: m.slug,
            estimatedHours: m.allocatedHours,
            reason: m.category === 'WEAK' ? 'Targeted gap remediation' : 'Required prerequisite',
            completionCriteria: `Demonstrate proficiency in ${m.name}.`,
          })
        }
      }
    }

    // 4. Validate Prerequisite Sequence (Topological Order)
    const linearTopics: { moduleIdx: number; topicIdx: number; slug: string }[] = []
    roadmap.modules.forEach((mod, mIdx) => {
      mod.topics.forEach((t, tIdx) => {
        linearTopics.push({ moduleIdx: mIdx, topicIdx: tIdx, slug: t.skillSlug })
      })
    })

    const topicIndexMap = new Map<string, number>()
    linearTopics.forEach((item, idx) => {
      topicIndexMap.set(item.slug, idx)
    })

    let hasOrderViolation = false
    for (const item of gapAnalysis.scheduledSkillsInDagOrder) {
      const itemPos = topicIndexMap.get(item.slug)
      if (itemPos === undefined) continue

      for (const preSlug of item.prerequisites) {
        // If prereq is already mastered, it is satisfied
        if (skippedSlugSet.has(preSlug)) continue

        const prePos = topicIndexMap.get(preSlug)
        if (prePos !== undefined && prePos > itemPos) {
          hasOrderViolation = true
          warnings.push(
            `Prerequisite ordering violation: "${preSlug}" was placed after dependent "${item.slug}".`,
          )
        }
      }
    }

    // If severe order violations exist, fall back to the deterministic topological schedule
    if (hasOrderViolation) {
      this.logger.warn(`Prerequisite violations detected. Rebuilding sequential DAG order.`)
      roadmap = this.plannerAgent.createDeterministicFallbackRoadmap(
        goal,
        gapAnalysis.durationWeeks,
        gapAnalysis.totalHoursBudget,
        gapAnalysis,
      )
    }

    // 5. Validate & Repair Week Ranges
    const maxWeeks = gapAnalysis.durationWeeks
    roadmap.durationWeeks = maxWeeks

    const totalModCount = roadmap.modules.length
    roadmap.modules.forEach((mod, idx) => {
      // Calculate realistic pacing across durationWeeks
      const idealStart = Math.min(maxWeeks, Math.floor((idx / totalModCount) * maxWeeks) + 1)
      const idealEnd =
        idx === totalModCount - 1
          ? maxWeeks
          : Math.min(
              maxWeeks,
              Math.max(idealStart, Math.floor(((idx + 1) / totalModCount) * maxWeeks)),
            )

      mod.weekStart = mod.weekStart ? Math.max(1, Math.min(mod.weekStart, maxWeeks)) : idealStart
      mod.weekEnd = mod.weekEnd
        ? Math.max(mod.weekStart, Math.min(mod.weekEnd, maxWeeks))
        : idealEnd

      // Assign Phase if missing
      if (!mod.phase) {
        const progressFraction = (idx + 1) / totalModCount
        mod.phase =
          progressFraction <= 0.25
            ? 'Phase 1: Foundations & Mental Models'
            : progressFraction <= 0.6
              ? 'Phase 2: Core Architecture & Implementation'
              : progressFraction <= 0.85
                ? 'Phase 3: Advanced Optimization & Specialization'
                : 'Phase 4: Production Capstone & Synthesis'
      }

      // Enforce high priority for weak skills
      const hasWeakSkill = mod.topics.some((t) => {
        const matched = gapAnalysis.scheduledSkillsInDagOrder.find((s) => s.slug === t.skillSlug)
        return matched?.category === 'WEAK'
      })
      if (hasWeakSkill) {
        mod.priority = 'HIGH'
      }

      // Ensure reason is meaningful
      if (!mod.reason || mod.reason.length < 15 || mod.reason.includes('important for learning')) {
        mod.reason = hasWeakSkill
          ? `High priority module: focuses on essential foundational skills flagged as weak during diagnostic assessment.`
          : `Core curriculum module: advances competencies in ${mod.title} required for ${goal}.`
      }

      // Ensure completionCriteria is set
      if (!mod.completionCriteria || mod.completionCriteria.length < 10) {
        mod.completionCriteria = `Pass all checkpoint quizzes with >=75% score and complete hands-on practice items for ${mod.title}.`
      }
    })

    // 6. Validate & Strictly Contain Time Budget
    let calculatedTotalHours = 0
    for (const mod of roadmap.modules) {
      let modHours = 0
      for (const t of mod.topics) {
        modHours += t.estimatedHours
      }
      mod.estimatedHours = Number(modHours.toFixed(1))
      calculatedTotalHours += mod.estimatedHours
    }

    if (calculatedTotalHours > budget || calculatedTotalHours < budget * 0.85) {
      warnings.push(
        `Total hours (${String(calculatedTotalHours)}h) deviated from budget (${String(budget)}h). Scaling module hours strictly to fit budget.`,
      )
      const scale = budget / (calculatedTotalHours || 1)
      let adjustedTotal = 0
      for (const mod of roadmap.modules) {
        for (const t of mod.topics) {
          t.estimatedHours = Math.max(0.5, Number((t.estimatedHours * scale).toFixed(1)))
        }
        mod.estimatedHours = Number(
          mod.topics.reduce((sum, t) => sum + t.estimatedHours, 0).toFixed(1),
        )
        adjustedTotal += mod.estimatedHours
      }
      calculatedTotalHours = Number(adjustedTotal.toFixed(1))
    }

    roadmap.totalHours = Math.min(budget, Number(calculatedTotalHours.toFixed(1)))

    // Ensure skipped topics are synchronized
    roadmap.skippedTopics = gapAnalysis.skippedTopics

    return {
      isValid: warnings.length === 0,
      repairedRoadmap: roadmap,
      warnings,
    }
  }
}
