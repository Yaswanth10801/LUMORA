import { BadRequestException, Inject, Injectable } from '@nestjs/common'

import { AiService } from '../../ai/ai.service'

import { DagValidatorService } from './dag-validator.service'
import { SkillGraphService } from './skill-graph.service'

import type { AuthenticatedUser } from '../../../common/authenticated-request'

export interface GenerateGraphRequest {
  goal: string
  domain?: string
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
  maxSkills?: number
  hoursPerWeek?: number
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
  ) {}

  async generateGraph(
    user: AuthenticatedUser,
    request: GenerateGraphRequest,
  ): Promise<GenerateGraphResult> {
    const {
      goal,
      domain = 'Technology',
      userLevel = 'INTERMEDIATE',
      maxSkills = 10,
      hoursPerWeek = 10,
    } = request

    if (!goal || goal.trim().length === 0) {
      throw new BadRequestException('Goal prompt cannot be empty')
    }

    const levelGuidance =
      {
        BEGINNER:
          'The user is a BEGINNER. Start from the ground up with foundational concepts, core syntax, elementary mental models, and gentle step-by-step primitives.',
        INTERMEDIATE:
          'The user is INTERMEDIATE. Skip basic syntax; focus on architecture, design patterns, state management, idiomatic practices, and real-world tools.',
        ADVANCED:
          'The user is ADVANCED. Skip all basics. Focus on systems internals, concurrency, performance optimization, zero-cost abstractions, production scaling, and resilience.',
      }[userLevel] ?? `The user experience level is ${userLevel}.`

    const systemPrompt = `
You are Lumora's Curriculum & Knowledge Graph Architect.
Your task is to decompose the user's specific learning goal into a strict Directed Acyclic Graph (DAG) of prerequisite skills tailored precisely to their background and weekly study commitment.

LEARNER PROFILE:
- Target Goal: "${goal}"
- Domain: "${domain}"
- Experience Level: ${userLevel} (${levelGuidance})
- Weekly Commitment: ${hoursPerWeek} hours/week

RULES:
1. Every skill must have a unique alphanumeric slug (e.g. "${goal
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 10)}-foundations").
2. The relationships MUST form a strict DAG without any cycles (A cannot depend on B if B depends on A).
3. Foundational skills must have 0 prerequisites (roots).
4. Advanced skills build on foundational skills.
5. Provide between 6 and ${String(Math.max(maxSkills, 8))} skills strictly relevant to "${goal}".
6. DO NOT force or output generic web development (like HTML/CSS/React) UNLESS the user explicitly asked for HTML/CSS or React. Focus 100% on the exact topic, language, framework, or tools requested in "${goal}".
7. Calibrate difficulty (1 to 5) and estimated minutes based on the learner's experience level (${userLevel}) and weekly hours (${hoursPerWeek} hrs/week).
8. Format your output strictly as a single JSON object matching this schema:

{
  "summary": "Brief 1-sentence overview of this personalized knowledge graph",
  "skills": [
    {
      "slug": "skill-slug",
      "name": "Skill Name",
      "description": "Specific coverage for this skill",
      "domain": "${domain}",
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
          query: `Generate a personalized curriculum DAG for goal: "${goal}", Level: ${userLevel}, Weekly commitment: ${hoursPerWeek} hours/week. Return only the JSON object.`,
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
      console.warn('[AiSkillGenerator] Fallback synthesis active:', err)
      generatedJson = this.createCuratedGoalGraph(goal, domain, userLevel, hoursPerWeek)
    }

    const skills = generatedJson.skills ?? []
    const rawRelationships = generatedJson.relationships ?? []

    if (skills.length === 0) {
      const fallback = this.createCuratedGoalGraph(goal, domain, userLevel, hoursPerWeek)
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
        `Structured ${String(skills.length)}-node prerequisite skill graph for ${goal}.`,
      cyclesDetected: initialValidation.hasCycle,
      cycleCountPruned: cyclesPruned,
    }
  }

  private createCuratedGoalGraph(
    goal: string,
    domain: string,
    userLevel = 'INTERMEDIATE',
    hoursPerWeek = 10,
  ): { summary: string; skills: GeneratedSkillItem[]; relationships: GeneratedRelationshipItem[] } {
    const slugPrefix =
      goal
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 15) || 'skill'

    const levelDiff = userLevel === 'BEGINNER' ? 1 : userLevel === 'ADVANCED' ? 3 : 2
    const estMultiplier = Math.max(30, Math.min(90, Math.round((hoursPerWeek / 5) * 30)))

    const skills: GeneratedSkillItem[] = [
      {
        slug: `${slugPrefix}-foundations`,
        name: `${goal} Core Fundamentals`,
        description: `Essential mental models, core principles, environment setup, and grammar for ${goal}.`,
        domain,
        subject: goal,
        difficulty: levelDiff,
        estimatedMinutes: estMultiplier,
        learningObjectives: [
          `Understand foundational principles of ${goal}`,
          `Configure and initialize development workflow`,
        ],
      },
      {
        slug: `${slugPrefix}-architecture`,
        name: `${goal} Architecture & Tooling`,
        description: `Structural conventions, standard libraries, idiomatic patterns, and project design for ${goal}.`,
        domain,
        subject: goal,
        difficulty: levelDiff + 1,
        estimatedMinutes: estMultiplier + 15,
        learningObjectives: [
          `Design robust structure and component boundaries`,
          `Leverage idiomatic tooling and package ecosystems`,
        ],
      },
      {
        slug: `${slugPrefix}-mechanics`,
        name: `${goal} Implementation Mechanics`,
        description: `Practical implementation workflows, data handling, interfaces, and core operations in ${goal}.`,
        domain,
        subject: goal,
        difficulty: levelDiff + 1,
        estimatedMinutes: estMultiplier + 20,
        learningObjectives: [
          `Implement end-to-end features and business logic`,
          `Handle input validation and edge cases`,
        ],
      },
      {
        slug: `${slugPrefix}-async-concurrency`,
        name: `${goal} Concurrency & Error Resilience`,
        description: `Asynchronous execution, failure handling, recovery patterns, and memory safety in ${goal}.`,
        domain,
        subject: goal,
        difficulty: Math.min(5, levelDiff + 2),
        estimatedMinutes: estMultiplier + 30,
        learningObjectives: [
          `Implement reliable asynchronous workflows`,
          `Design fault-tolerant error boundaries`,
        ],
      },
      {
        slug: `${slugPrefix}-optimization`,
        name: `${goal} Performance & Production Hardening`,
        description: `Benchmarking, zero-cost abstractions, scaling trade-offs, security, and monitoring for ${goal}.`,
        domain,
        subject: goal,
        difficulty: Math.min(5, levelDiff + 2),
        estimatedMinutes: estMultiplier + 25,
        learningObjectives: [
          `Profile and eliminate latency bottlenecks`,
          `Enforce security best practices and resilience`,
        ],
      },
      {
        slug: `${slugPrefix}-capstone`,
        name: `${goal} Production Capstone`,
        description: `Comprehensive real-world project integrating full lifecycle, testing, CI/CD, and deployment for ${goal}.`,
        domain,
        subject: goal,
        difficulty: Math.min(5, levelDiff + 3),
        estimatedMinutes: estMultiplier + 45,
        learningObjectives: [
          `Deploy a production-ready application end-to-end`,
          `Verify correctness through integration test suites`,
        ],
      },
    ]

    const relationships: GeneratedRelationshipItem[] = [
      {
        sourceSlug: `${slugPrefix}-foundations`,
        targetSlug: `${slugPrefix}-architecture`,
        type: 'PREREQUISITE',
        strength: 1.0,
      },
      {
        sourceSlug: `${slugPrefix}-architecture`,
        targetSlug: `${slugPrefix}-mechanics`,
        type: 'PREREQUISITE',
        strength: 1.0,
      },
      {
        sourceSlug: `${slugPrefix}-mechanics`,
        targetSlug: `${slugPrefix}-async-concurrency`,
        type: 'PREREQUISITE',
        strength: 1.0,
      },
      {
        sourceSlug: `${slugPrefix}-async-concurrency`,
        targetSlug: `${slugPrefix}-optimization`,
        type: 'PREREQUISITE',
        strength: 1.0,
      },
      {
        sourceSlug: `${slugPrefix}-optimization`,
        targetSlug: `${slugPrefix}-capstone`,
        type: 'PREREQUISITE',
        strength: 1.0,
      },
    ]

    return {
      summary: `Tailored ${userLevel.toLowerCase()} curriculum path for ${goal} calibrated for ${hoursPerWeek} hrs/week.`,
      skills,
      relationships,
    }
  }
}
