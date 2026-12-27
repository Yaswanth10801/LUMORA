import { BadRequestException, Inject, Injectable } from '@nestjs/common'

import { AiService } from '../../ai/ai.service'

import { DagValidatorService } from './dag-validator.service'
import { GoalDomainAnalyzerService } from './goal-domain-analyzer.service'
import { SkillGraphService } from './skill-graph.service'

import type { AuthenticatedUser } from '../../../common/authenticated-request'

export interface GenerateGraphRequest {
  goal: string
  domain?: string
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
  maxSkills?: number
  hoursPerWeek?: number
  durationWeeks?: number
  targetOutcome?: string
}

export interface GeneratedSkillItem {
  slug: string
  name: string
  description: string
  domain: string
  subject: string
  difficulty: number
  estimatedMinutes: number
  learningObjectives: string[]
}

export interface GeneratedRelationshipItem {
  sourceSlug: string
  targetSlug: string
  type: string
  strength: number
}

export interface GenerateGraphResult {
  goal: string
  skills: GeneratedSkillItem[]
  relationships: GeneratedRelationshipItem[]
  summary: string
  cyclesDetected: boolean
  cycleCountPruned: number
}

@Injectable()
export class AiSkillGeneratorService {
  constructor(
    @Inject(AiService) private readonly aiService: AiService,
    @Inject(DagValidatorService) private readonly dagValidator: DagValidatorService,
    @Inject(SkillGraphService) private readonly skillGraph: SkillGraphService,
    @Inject(GoalDomainAnalyzerService) private readonly domainAnalyzer: GoalDomainAnalyzerService,
  ) {}

  async generateGraph(
    user: AuthenticatedUser,
    request: GenerateGraphRequest,
  ): Promise<GenerateGraphResult> {
    const {
      goal,
      domain: explicitDomain,
      userLevel = 'INTERMEDIATE',
      hoursPerWeek = 10,
      durationWeeks = 12,
      targetOutcome = 'INTERMEDIATE',
    } = request

    if (!goal || goal.trim().length === 0) {
      throw new BadRequestException('Goal prompt cannot be empty')
    }

    // 1. Goal Understanding & Domain Classification Stage
    const domainInfo = this.domainAnalyzer.analyzeGoal(goal, explicitDomain)

    const totalHoursBudget = durationWeeks * hoursPerWeek
    const dynamicSkillTarget = Math.max(
      6,
      Math.min(
        18,
        totalHoursBudget >= 120 ? 14 : totalHoursBudget >= 80 ? 11 : totalHoursBudget >= 40 ? 8 : 6,
      ),
    )
    const effectiveMaxSkills = request.maxSkills ?? dynamicSkillTarget
    const effectiveMinSkills = Math.max(5, Math.floor(effectiveMaxSkills * 0.75))

    const levelGuidanceMap: Record<string, string> = {
      BEGINNER:
        'The user is a BEGINNER. Start from the ground up with foundational concepts, core syntax/mechanics, elementary mental models, and gentle step-by-step primitives.',
      INTERMEDIATE:
        'The user is INTERMEDIATE. Skip basic introductions; focus on practical execution, structural depth, idiomatic practices, and real-world tools.',
      ADVANCED:
        'The user is ADVANCED. Skip all basics. Focus on high-level nuances, complex optimization, edge cases, production scaling, and synthesis.',
    }
    const levelGuidance =
      levelGuidanceMap[userLevel] ?? `The user experience level is ${userLevel}.`

    const systemPrompt = `
You are Lumora's Curriculum & Knowledge Graph Architect.
Your task is to decompose the user's specific learning goal into a strict Directed Acyclic Graph (DAG) of prerequisite skills tailored precisely to their background, target outcome, and total study commitment.

LEARNER PROFILE & CONSTRAINTS:
- Target Goal: "${goal}"
- Analyzed Domain: "${domainInfo.domain}"
- Domain Category: ${domainInfo.category}
- Experience Level: ${userLevel} (${levelGuidance})
- Target Outcome: ${targetOutcome}
- Duration: ${String(durationWeeks)} weeks
- Weekly Commitment: ${String(hoursPerWeek)} hours/week
- Total Allocated Budget: ${String(totalHoursBudget)} hours
- Domain Progression Phases:
  1. ${domainInfo.phases[0]}
  2. ${domainInfo.phases[1]}
  3. ${domainInfo.phases[2]}
  4. ${domainInfo.phases[3]}

RULES:
1. Every skill must have a unique alphanumeric slug (e.g. "${goal
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 10)}-foundations").
2. The relationships MUST form a strict DAG without any cycles (A cannot depend on B if B depends on A).
3. Foundational skills must have 0 prerequisites (roots).
4. Advanced skills build on foundational skills.
5. Provide between ${String(effectiveMinSkills)} and ${String(effectiveMaxSkills)} granular, focused competencies strictly relevant to "${goal}" within the domain of "${domainInfo.domain}".
6. CRITICAL DOMAIN INTEGRITY:
   - For Medicine / Anatomy: Focus on organ systems, histological structures, physiological mechanics, and clinical correlations. DO NOT output code, syntax, or software engineering.
   - For Creative Arts / Photography: Focus on camera optics, exposure, framing, lighting dynamics, and creative workflows. DO NOT output code, algorithms, or CI/CD.
   - For Business / Marketing: Focus on market analysis, customer journeys, SEO, funnel conversion, and growth analytics. DO NOT output software testing or unit tests.
   - For SQL / Databases: Focus on relational tables, SELECT queries, joins, aggregations, CTEs, and window functions.
   - For Programming / DSA: Focus on language constructs, algorithms, data structures, and algorithmic complexity.
7. Calibrate difficulty (1 to 5) and estimated minutes based on the learner's experience level (${userLevel}) and total budget (${String(totalHoursBudget)} hrs).
8. Format your output strictly as a single JSON object matching this schema:

{
  "summary": "Brief 1-sentence overview of this personalized knowledge graph",
  "skills": [
    {
      "slug": "skill-slug",
      "name": "Skill Name",
      "description": "Specific coverage for this skill",
      "domain": "${domainInfo.domain}",
      "subject": "${goal}",
      "difficulty": 2,
      "estimatedMinutes": 45,
      "learningObjectives": ["Objective 1", "Objective 2"]
    }
  ],
  "relationships": [
    {
      "sourceSlug": "prerequisite-slug",
      "targetSlug": "dependent-slug",
      "type": "PREREQUISITE",
      "strength": 1.0
    }
  ]
}

DO NOT include markdown fences, thoughts, or text outside the JSON object.
`

    let generatedJson: {
      summary?: string
      skills?: GeneratedSkillItem[]
      relationships?: GeneratedRelationshipItem[]
    } = {}

    try {
      const response = await this.aiService.chat(user, {
        templateId: 'tutor.chat',
        templateVersion: 1,
        variables: {
          systemPrompt,
          query: `Generate a personalized curriculum DAG for goal: "${goal}", Domain: ${domainInfo.domain}, Level: ${userLevel}, Weekly commitment: ${String(hoursPerWeek)} hours/week. Return only the JSON object.`,
        },
        cache: false,
        bypassCache: true,
      })

      const raw = response.content.trim()
      const jsonStart = raw.indexOf('{')
      const jsonEnd = raw.lastIndexOf('}')
      if (jsonStart !== -1 && jsonEnd !== -1) {
        generatedJson = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as typeof generatedJson
      }
    } catch (err) {
      console.warn('[AiSkillGenerator] Fallback domain synthesis active:', err)
      generatedJson = this.domainAnalyzer.synthesizeDomainGraph(
        goal,
        domainInfo,
        userLevel,
        hoursPerWeek,
      )
    }

    const skills = generatedJson.skills ?? []
    const rawRelationships = generatedJson.relationships ?? []

    if (skills.length === 0) {
      const fallback = this.domainAnalyzer.synthesizeDomainGraph(
        goal,
        domainInfo,
        userLevel,
        hoursPerWeek,
      )
      skills.push(...fallback.skills)
      rawRelationships.push(...fallback.relationships)
    }

    // Validate DAG and auto-prune cycles
    const nodeSlugs = skills.map((s) => s.slug)
    const rawEdges = rawRelationships.map((r) => ({
      source: r.sourceSlug,
      target: r.targetSlug,
      relationship: r.type,
    }))

    const initialValidation = this.dagValidator.validateDag(nodeSlugs, rawEdges)
    let safeRelationships = rawRelationships
    let cyclesPruned = 0

    if (initialValidation.hasCycle) {
      const safeEdges = this.dagValidator.pruneCycles(nodeSlugs, rawEdges)
      cyclesPruned = rawEdges.length - safeEdges.length
      const safeEdgeSet = new Set(safeEdges.map((e) => `${e.source}->${e.target}`))
      safeRelationships = rawRelationships.filter((r) =>
        safeEdgeSet.has(`${r.sourceSlug}->${r.targetSlug}`),
      )
    }

    // Persist verified skills & edges into the database
    try {
      await this.skillGraph.importValidatedGraph(skills, safeRelationships)
    } catch (err) {
      console.warn('[AiSkillGenerator] DB persistence note:', err)
    }

    return {
      goal,
      skills,
      relationships: safeRelationships,
      summary:
        generatedJson.summary ??
        `Structured ${String(skills.length)}-node prerequisite skill graph for ${goal} (${domainInfo.domain}).`,
      cyclesDetected: initialValidation.hasCycle,
      cycleCountPruned: cyclesPruned,
    }
  }
}
