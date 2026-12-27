import { Inject, Injectable, Logger } from '@nestjs/common'
import { z } from 'zod'

import { AiService } from '../../ai/ai.service'
import { StructuredOutputService } from '../../ai/structured-output.service'
import { GoalDomainAnalyzerService } from '../skills/goal-domain-analyzer.service'

import type { LearnerKnowledgeModel } from './learner-model.service'
import type { SkillGapAnalysisResult } from './skill-gap-analyzer.service'
import type { AuthenticatedUser } from '../../../common/authenticated-request'

export const PlannerOutputSchema = z.object({
  title: z.string(),
  durationWeeks: z.number(),
  totalHours: z.number(),
  isFallback: z.boolean().default(false).optional(),
  modules: z.array(
    z.object({
      title: z.string(),
      phase: z.string().optional(),
      description: z.string(),
      reason: z.string(), // Plain-English pedagogical reason for recommendation
      weekStart: z.number(),
      weekEnd: z.number(),
      estimatedHours: z.number(),
      priority: z.enum(['HIGH', 'MEDIUM', 'FOUNDATIONAL', 'REVISION']),
      completionCriteria: z.string().optional(),
      topics: z.array(
        z.object({
          title: z.string(),
          skillSlug: z.string(),
          estimatedHours: z.number(),
          reason: z.string(),
          completionCriteria: z.string(),
          activities: z
            .array(
              z.object({
                title: z.string(),
                type: z.string(), // VIDEO, ARTICLE, EXERCISE, QUIZ, PROJECT, REVISION
                estMinutes: z.number(),
                completionCriteria: z.string().optional(),
              }),
            )
            .optional(),
        }),
      ),
      milestones: z.array(z.string()).default([]),
    }),
  ),
  skippedTopics: z
    .array(
      z.object({
        skillSlug: z.string(),
        skillName: z.string(),
        mastery: z.number(),
        reason: z.string(),
        savedHours: z.number().optional(),
      }),
    )
    .default([]),
})

export type PlannerOutput = z.infer<typeof PlannerOutputSchema>

export interface PlannerAgentInput {
  goal: string
  targetOutcome?: string
  durationWeeks: number
  hoursPerWeek: number
  motivation?: string
  gapAnalysis: SkillGapAnalysisResult
  learnerModel: LearnerKnowledgeModel
}

@Injectable()
export class PlannerAgentService {
  private readonly logger = new Logger(PlannerAgentService.name)

  constructor(
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(StructuredOutputService) private readonly structuredOutput: StructuredOutputService,
    @Inject(GoalDomainAnalyzerService) private readonly domainAnalyzer: GoalDomainAnalyzerService,
  ) {}

  /**
   * Builds the rich system prompt for the Planner Agent incorporating all verified multi-dimensional learner signals.
   */
  public buildSystemPrompt(input: PlannerAgentInput): string {
    const {
      goal,
      targetOutcome = 'INTERMEDIATE',
      durationWeeks,
      hoursPerWeek,
      motivation = 'Career',
      gapAnalysis,
      learnerModel,
    } = input

    const totalHoursBudget = gapAnalysis.totalHoursBudget
    const domainInfo = this.domainAnalyzer.analyzeGoal(goal)

    // Build structured skill context for LLM with multi-dimensional personalization
    const orderedSkillsContext = gapAnalysis.scheduledSkillsInDagOrder.map((s, idx) => {
      const item: Record<string, unknown> = {
        sequenceIndex: idx + 1,
        slug: s.slug,
        name: s.name,
        description: s.description,
        category: s.category,
        priority: s.priority,
        allocatedHours: s.allocatedHours,
        prerequisites: s.prerequisites,
        masteryPct: Math.round(s.mastery * 100),
      }

      // Multi-dimensional capability signals (omitted when null/empty)
      if (s.conceptualUnderstanding !== null && s.conceptualUnderstanding !== undefined) {
        item.conceptualUnderstandingPct = Math.round(s.conceptualUnderstanding * 100)
      }
      if (s.practicalAbility !== null && s.practicalAbility !== undefined) {
        item.practicalAbilityPct = Math.round(s.practicalAbility * 100)
      }
      if (s.understands && s.understands.length > 0) {
        item.understands = s.understands
      }
      if (s.strugglesWith && s.strugglesWith.length > 0) {
        item.strugglesWith = s.strugglesWith
      }
      if (typeof s.decayDays === 'number' && s.decayDays >= 14) {
        item.retentionWarning = `Retention warning: skill has not been practiced for ${String(s.decayDays)} days.`
      }

      return item
    })

    const skippedContext = gapAnalysis.skippedTopics.map((st) => ({
      slug: st.skillSlug,
      name: st.skillName,
      masteryPct: Math.round(st.mastery * 100),
      reason: st.reason,
    }))

    const misconceptionsSection =
      learnerModel.globalMisconceptions.length > 0
        ? `\nKnown Misconceptions:\n${learnerModel.globalMisconceptions.map((m) => `- ${m}`).join('\n')}`
        : ''

    return `You are Lumora's Curriculum Planner Agent.
Your responsibility is to take a deterministic Directed Acyclic Graph (DAG) of prerequisite skills, skill gaps, and learner knowledge, and synthesize an engaging, highly granular, personalized learning roadmap structured into EXACTLY ${String(gapAnalysis.targetModuleCount)} distinct, pedagogically focused modules spanning ${String(durationWeeks)} weeks.

LEARNER PROFILE & CONSTRAINTS:
- Goal: "${goal}"
- Domain: "${domainInfo.domain}"
- Category: ${domainInfo.category}
- Target Outcome: ${targetOutcome}
- Duration: ${String(durationWeeks)} weeks
- Weekly Commitment: ${String(hoursPerWeek)} hours/week
- STRICT TOTAL TIME BUDGET: ${String(totalHoursBudget)} learning hours (sum of all module hours MUST equal this budget)
- Primary Motivation: ${motivation}
${learnerModel.globalStrengths.length > 0 ? `- Strengths: ${learnerModel.globalStrengths.join(', ')}` : ''}
${learnerModel.globalWeaknesses.length > 0 ? `- Known Weaknesses: ${learnerModel.globalWeaknesses.join(', ')}` : ''}${misconceptionsSection}
${learnerModel.selfReportedBackground ? `- Self-Reported Background: "${learnerModel.selfReportedBackground}"` : ''}

DETERMINISTIC PREREQUISITE & GAP ANALYSIS (SOURCE OF TRUTH):
- Active Skills to Schedule (IN EXACT PREREQUISITE ORDER):
${JSON.stringify(orderedSkillsContext, null, 2)}

- Mastered Skills (SKIPPED):
${JSON.stringify(skippedContext, null, 2)}

RULES:
1. Every active skill listed above MUST be included in the roadmap topics.
2. The sequence MUST strictly respect prerequisite order (e.g. foundational topics first, dependent topics later).
3. Group skills into EXACTLY ${String(gapAnalysis.targetModuleCount)} coherent, non-duplicate modules with clear conceptual boundaries.
   DO NOT create duplicate or near-duplicate modules.
4. Structure modules sequentially into these 4 domain-tailored phases:
   - Early progression (0-25%): "${domainInfo.phases[0]}"
   - Intermediate progression (25-60%): "${domainInfo.phases[1]}"
   - Advanced progression (60-85%): "${domainInfo.phases[2]}"
   - Capstone & Synthesis (85-100%): "${domainInfo.phases[3]}"
5. Assign progressive week ranges (e.g. Module 1: weekStart: 1, weekEnd: 1; Module 2: weekStart: 2, weekEnd: 2) spanning the full ${String(durationWeeks)} weeks.
6. In every module, provide a clear, plain-English "reason" explaining why it is recommended based on the learner's demonstrated skills and gaps.
7. For weak skills (category: "WEAK"), assign priority "HIGH" and provide more estimated hours and hands-on practice.
8. For skipped topics, explain why they were skipped based on sufficient mastery and include savedHours.
9. Every topic MUST define concrete "completionCriteria" strictly calibrated to "${domainInfo.domain}".
10. The sum of estimatedHours across all modules MUST equal ${String(totalHoursBudget)} hours (±5%).
11. MULTI-DIMENSIONAL PERSONALIZATION SIGNALS (PLANNING GUIDELINES):
   - IF conceptual understanding is high but practical ability is low: Prioritize exercises, implementation tasks, and projects. Do not waste roadmap time repeating basic theory.
   - IF practical ability is high but conceptual understanding is low: Include conceptual explanation and targeted theory before advanced implementation.
   - IF strugglesWith contains a specific concept: Include targeted remediation for that concept.
   - IF a known misconception exists: Explicitly address/correct the misconception before building advanced knowledge on top of it.
   - IF decayDays >= 14: Include a short refresher/retrieval activity before advanced material.
   (These are planning signals, NOT rigid schema constraints.)
12. Return ONLY a single JSON object matching this schema:
{
  "title": "Personalized: ${goal}",
  "durationWeeks": ${String(durationWeeks)},
  "totalHours": ${String(totalHoursBudget)},
  "modules": [
    {
      "title": "Module Title",
      "phase": "${domainInfo.phases[0]}",
      "description": "Module pedagogical description",
      "reason": "Why this module is recommended for this specific learner",
      "weekStart": 1,
      "weekEnd": 2,
      "estimatedHours": 10,
      "priority": "HIGH",
      "completionCriteria": "Complete all module challenges and quiz >=75%",
      "topics": [
        {
          "title": "Topic Title",
          "skillSlug": "skill-slug",
          "estimatedHours": 5,
          "reason": "Why this topic is needed",
          "completionCriteria": "What the learner should be able to do"
        }
      ],
      "milestones": ["Milestone checkpoint 1"]
    }
  ],
  "skippedTopics": [
    {
      "skillSlug": "skill-slug",
      "skillName": "Skill Name",
      "mastery": 0.95,
      "reason": "Skipped due to demonstrated mastery",
      "savedHours": 12.0
    }
  ]
}

DO NOT include markdown fences, comments, or prose outside the JSON.`
  }

  /**
   * Invokes the Planner Agent with rich structured learner context to generate a pedagogical, personalized roadmap.
   */
  async planPersonalizedRoadmap(
    user: AuthenticatedUser,
    input: PlannerAgentInput,
  ): Promise<PlannerOutput> {
    const { goal, durationWeeks, gapAnalysis } = input

    const totalHoursBudget = gapAnalysis.totalHoursBudget
    const systemPrompt = this.buildSystemPrompt(input)

    let generatedText = ''
    try {
      const response = await this.aiService.chat(user, {
        templateId: 'tutor.chat',
        templateVersion: 1,
        variables: {
          systemPrompt,
          query: `Generate the personalized roadmap JSON for goal "${goal}". Return only the JSON object.`,
        },
        cache: false,
        bypassCache: true,
      })
      generatedText = response.content.trim()
    } catch (err) {
      this.logger.warn(
        `AI planner invocation fallback: ${err instanceof Error ? err.message : String(err)}`,
      )
    }

    // Parse and validate with StructuredOutputService
    if (generatedText) {
      const jsonStart = generatedText.indexOf('{')
      const jsonEnd = generatedText.lastIndexOf('}')
      if (jsonStart !== -1 && jsonEnd !== -1) {
        try {
          const parsed = this.structuredOutput.parse(
            PlannerOutputSchema,
            generatedText.slice(jsonStart, jsonEnd + 1),
          ) as PlannerOutput
          return { ...parsed, isFallback: false }
        } catch (e) {
          this.logger.warn(
            `Failed to parse AI planner output JSON via StructuredOutputService: ${e instanceof Error ? e.message : String(e)}`,
          )
        }
      }
    }

    // Deterministic fallback planner if AI failed or returned invalid JSON
    return this.createDeterministicFallbackRoadmap(
      goal,
      durationWeeks,
      totalHoursBudget,
      gapAnalysis,
    )
  }

  /**
   * Invokes the real AI model directly without catching or falling back.
   * Throws on failure. Used for background refinement within the 15-minute upgrade window.
   */
  async planWithRealAiModel(
    user: AuthenticatedUser,
    input: PlannerAgentInput,
  ): Promise<PlannerOutput> {
    const { goal } = input
    const systemPrompt = this.buildSystemPrompt(input)
    const response = await this.aiService.chat(user, {
      templateId: 'tutor.chat',
      templateVersion: 1,
      variables: {
        systemPrompt,
        query: `Generate the personalized roadmap JSON for goal "${goal}". Return only the JSON object.`,
      },
      cache: false,
      bypassCache: true,
    })
    const generatedText = response.content.trim()
    const jsonStart = generatedText.indexOf('{')
    const jsonEnd = generatedText.lastIndexOf('}')
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error('AI output did not contain valid JSON object delimiters')
    }
    const parsed = this.structuredOutput.parse(
      PlannerOutputSchema,
      generatedText.slice(jsonStart, jsonEnd + 1),
    ) as PlannerOutput
    return { ...parsed, isFallback: false }
  }

  /**
   * Deterministically clusters the scheduled DAG skills into modules if AI is unavailable or fails validation.
   */
  public createDeterministicFallbackRoadmap(
    goal: string,
    durationWeeks: number,
    totalHoursBudget: number,
    gapAnalysis: SkillGapAnalysisResult,
  ): PlannerOutput {
    const activeSkills = gapAnalysis.scheduledSkillsInDagOrder
    const targetCount =
      gapAnalysis.targetModuleCount || Math.max(3, Math.min(14, activeSkills.length))
    const moduleCount = Math.max(1, Math.min(activeSkills.length, targetCount))
    const skillsPerModule = Math.max(1, Math.floor(activeSkills.length / moduleCount))

    const modules: PlannerOutput['modules'] = []

    for (let mIdx = 0; mIdx < moduleCount; mIdx++) {
      const isLast = mIdx === moduleCount - 1
      const moduleSkills = isLast
        ? activeSkills.slice(mIdx * skillsPerModule)
        : activeSkills.slice(mIdx * skillsPerModule, (mIdx + 1) * skillsPerModule)

      if (moduleSkills.length === 0) continue

      // Calculate progressive week ranges
      const weekStart = Math.min(
        durationWeeks,
        Math.floor((mIdx / moduleCount) * durationWeeks) + 1,
      )
      const weekEnd = isLast
        ? durationWeeks
        : Math.min(
            durationWeeks,
            Math.max(weekStart, Math.floor(((mIdx + 1) / moduleCount) * durationWeeks)),
          )

      const modHours = moduleSkills.reduce((sum, s) => sum + s.allocatedHours, 0)

      const highestPriority = moduleSkills.some((s) => s.priority === 'HIGH')
        ? 'HIGH'
        : moduleSkills.some((s) => s.priority === 'FOUNDATIONAL')
          ? 'FOUNDATIONAL'
          : 'MEDIUM'

      // Assign Phase based on sequential progression and domain understanding
      const domainInfo = this.domainAnalyzer.analyzeGoal(goal)
      const progressFraction = mIdx / moduleCount
      const phase =
        progressFraction < 0.25
          ? domainInfo.phases[0]
          : progressFraction < 0.55
            ? domainInfo.phases[1]
            : progressFraction < 0.8
              ? domainInfo.phases[2]
              : domainInfo.phases[3]

      const hasWeakSkills = moduleSkills.some((s) => s.category === 'WEAK')
      const reason = hasWeakSkills
        ? `Prioritized because ${moduleSkills.map((s) => s.name).join(', ')} were identified as critical prerequisite skill gaps requiring reinforcement.`
        : `Advances the curriculum with ${moduleSkills.map((s) => s.name).join(', ')} to build end-to-end competency in ${goal}.`

      const primarySkill = moduleSkills[0]
      if (!primarySkill) continue

      // Deconstruct into rich topics using subskills
      const topics = moduleSkills.flatMap((s) => {
        const subskills = s.subskills.length > 0 ? s.subskills : [s.name]
        const hoursPerSub = Number((s.allocatedHours / subskills.length).toFixed(1))
        const firstStruggle = s.strugglesWith?.[0]
        return subskills.map((sub) => ({
          title: sub,
          skillSlug: s.slug,
          estimatedHours: Math.max(0.5, hoursPerSub),
          reason:
            s.category === 'WEAK'
              ? firstStruggle
                ? `Targeted gap remediation: ${firstStruggle}`
                : 'Targeted gap remediation'
              : 'Core prerequisite advancement',
          completionCriteria: `Demonstrate proficiency in ${sub} through domain practice exercises and assessments.`,
        }))
      })

      const completionCriteria =
        domainInfo.activityTone === 'CLINICAL'
          ? `Complete all anatomical modules, pass knowledge checkpoint quiz >=75%, and review clinical correlates for ${primarySkill.name}.`
          : domainInfo.activityTone === 'CREATIVE'
            ? `Complete all visual drills, pass technique check >=75%, and submit creative portfolio assignment for ${primarySkill.name}.`
            : domainInfo.activityTone === 'BUSINESS'
              ? `Complete all strategy modules, pass campaign check >=75%, and formulate case exercise for ${primarySkill.name}.`
              : domainInfo.activityTone === 'DATA'
                ? `Complete all SQL queries, pass data check >=75%, and execute analytical challenge for ${primarySkill.name}.`
                : `Complete all practical exercises, pass module checkpoint quiz >=75%, and verify competency in ${primarySkill.name}.`

      modules.push({
        title: primarySkill.name,
        phase,
        description: `Comprehensive mastery of ${moduleSkills.map((s) => s.name).join(', ')}.`,
        reason,
        weekStart,
        weekEnd,
        estimatedHours: Number(modHours.toFixed(1)),
        priority: highestPriority,
        completionCriteria,
        topics:
          topics.length > 0
            ? topics
            : [
                {
                  title: primarySkill.name,
                  skillSlug: primarySkill.slug,
                  estimatedHours: Number(modHours.toFixed(1)),
                  reason,
                  completionCriteria: `Demonstrate mastery of ${primarySkill.name}.`,
                },
              ],
        milestones: [
          `Checkpoint: Complete all practice exercises and verify understanding of ${primarySkill.name}`,
        ],
      })
    }

    return {
      title: `Personalized: ${goal}`,
      durationWeeks,
      totalHours: totalHoursBudget,
      isFallback: true,
      modules,
      skippedTopics: gapAnalysis.skippedTopics,
    }
  }
}
