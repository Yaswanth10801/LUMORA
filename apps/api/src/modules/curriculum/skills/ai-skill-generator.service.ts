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
    const { goal, domain = 'Technology', userLevel = 'INTERMEDIATE', maxSkills = 10 } = request

    if (!goal || goal.trim().length === 0) {
      throw new BadRequestException('Goal prompt cannot be empty')
    }

    const systemPrompt = `
You are Lumora's Curriculum & Knowledge Graph Architect.
Your task is to decompose the user's learning goal into a strict Directed Acyclic Graph (DAG) of prerequisite skills.

RULES:
1. Every skill must have a unique alphanumeric slug (e.g. "k8s-pod-networking").
2. The relationships MUST be a strict DAG without any cycles (A cannot depend on B if B depends on A).
3. Foundational skills must have 0 prerequisites (roots).
4. Advanced skills build on foundational skills.
5. Provide between 6 and ${String(Math.max(maxSkills, 12))} skills.
6. For Full Stack Web Development or web engineering goals, include the canonical progression:
   HTML -> CSS -> JavaScript -> Git & GitHub -> React -> Node.js -> Express -> Database -> Authentication -> Deployment -> Full Stack Project.
7. Format your output strictly as a single JSON object matching this schema:

{
  "summary": "Brief 1-sentence overview of this knowledge graph path",
  "skills": [
    {
      "slug": "python-core",
      "name": "Python Fundamentals",
      "description": "Core syntax, variables, and logic in Python",
      "domain": "${domain}",
      "subject": "Programming",
      "difficulty": 1,
      "estimatedMinutes": 45,
      "learningObjectives": ["Understand variables", "Write functions"]
    }
  ],
  "relationships": [
    {
      "sourceSlug": "python-core",
      "targetSlug": "ml-basics",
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
        variables: { systemPrompt, query: `Goal: ${goal}. Learner Level: ${userLevel}.` },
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
      generatedJson = this.createCuratedGoalGraph(goal, domain)
    }

    const skills = generatedJson.skills ?? []
    const rawRelationships = generatedJson.relationships ?? []

    if (skills.length === 0) {
      const fallback = this.createCuratedGoalGraph(goal, domain)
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
  ): { summary: string; skills: GeneratedSkillItem[]; relationships: GeneratedRelationshipItem[] } {
    if (/full\s*stack|web\s*dev|frontend|backend/i.test(goal)) {
      return {
        summary: `Comprehensive Full Stack Web Development curriculum from foundational HTML/CSS to deployed applications.`,
        skills: [
          {
            slug: 'html',
            name: 'HTML',
            description:
              'Semantic markup, HTML5 structural elements, accessible forms, and document object hierarchy.',
            domain: 'Web Development',
            subject: 'Frontend',
            difficulty: 1,
            estimatedMinutes: 60,
            learningObjectives: [
              'Semantic HTML tags and document structure',
              'Forms, inputs, and validation',
              'Web accessibility principles',
            ],
          },
          {
            slug: 'css',
            name: 'CSS',
            description:
              'Modern CSS styling, Box Model, Flexbox layout, CSS Grid, responsive media queries, and animations.',
            domain: 'Web Development',
            subject: 'Frontend',
            difficulty: 1,
            estimatedMinutes: 90,
            learningObjectives: [
              'Box model and positioning',
              'Flexbox and Grid layout systems',
              'Responsive design and CSS variables',
            ],
          },
          {
            slug: 'javascript',
            name: 'JavaScript',
            description:
              'Modern ECMAScript (ES6+), async programming, Promises, Fetch API, closures, and DOM manipulation.',
            domain: 'Web Development',
            subject: 'Frontend',
            difficulty: 2,
            estimatedMinutes: 120,
            learningObjectives: [
              'ES6+ syntax and data structures',
              'Async/await and HTTP requests',
              'DOM manipulation and event listeners',
            ],
          },
          {
            slug: 'git-github',
            name: 'Git & GitHub',
            description:
              'Version control fundamentals, branching strategies, merge conflicts, pull requests, and collaboration.',
            domain: 'Web Development',
            subject: 'DevOps & Tooling',
            difficulty: 1,
            estimatedMinutes: 45,
            learningObjectives: [
              'Git commits, branches, and merging',
              'Remote repositories on GitHub',
              'Pull request workflows and code review',
            ],
          },
          {
            slug: 'react',
            name: 'React',
            description:
              'Component architecture, JSX, hooks (useState, useEffect), state management, and modern SPA routing.',
            domain: 'Web Development',
            subject: 'Frontend',
            difficulty: 2,
            estimatedMinutes: 150,
            learningObjectives: [
              'Component lifecycle and JSX',
              'State and effect hooks',
              'Context and modular UI patterns',
            ],
          },
          {
            slug: 'nodejs',
            name: 'Node.js',
            description:
              'Server-side JavaScript runtime, Node event loop, file system, streams, npm packages, and CLI scripting.',
            domain: 'Web Development',
            subject: 'Backend',
            difficulty: 2,
            estimatedMinutes: 90,
            learningObjectives: [
              'Event loop and non-blocking I/O',
              'Node modules and package.json',
              'HTTP server and filesystem operations',
            ],
          },
          {
            slug: 'express',
            name: 'Express',
            description:
              'RESTful API construction, routing, middleware pipeline, request parsing, and error handling.',
            domain: 'Web Development',
            subject: 'Backend',
            difficulty: 2,
            estimatedMinutes: 90,
            learningObjectives: [
              'REST API route handlers',
              'Middleware pipeline design',
              'Input validation and error handling',
            ],
          },
          {
            slug: 'database',
            name: 'Database',
            description:
              'Relational data modeling, SQL queries, PostgreSQL, indexing, migrations, and Prisma ORM.',
            domain: 'Web Development',
            subject: 'Backend',
            difficulty: 2,
            estimatedMinutes: 120,
            learningObjectives: [
              'Relational schema design',
              'CRUD queries and JOINs',
              'Prisma ORM integration',
            ],
          },
          {
            slug: 'authentication',
            name: 'Authentication',
            description:
              'User security, password hashing with bcrypt, JWT tokens, session cookies, and RBAC authorization.',
            domain: 'Web Development',
            subject: 'Security',
            difficulty: 3,
            estimatedMinutes: 90,
            learningObjectives: [
              'Password hashing and salt',
              'JWT generation and verification',
              'Protected route authorization',
            ],
          },
          {
            slug: 'deployment',
            name: 'Deployment',
            description:
              'Containerization with Docker, CI/CD automated deployment pipelines, environment configuration, and cloud hosting.',
            domain: 'Web Development',
            subject: 'DevOps',
            difficulty: 3,
            estimatedMinutes: 90,
            learningObjectives: [
              'Docker container builds',
              'Cloud hosting deployment',
              'CI/CD pipeline configuration',
            ],
          },
          {
            slug: 'full-stack-project',
            name: 'Full Stack Project',
            description:
              'Capstone end-to-end full stack application tying React frontend, Express API, PostgreSQL database, and automated deployment.',
            domain: 'Web Development',
            subject: 'Full Stack',
            difficulty: 3,
            estimatedMinutes: 180,
            learningObjectives: [
              'Full stack architecture integration',
              'End-to-end testing and validation',
              'Production deployment and launch',
            ],
          },
        ],
        relationships: [
          { sourceSlug: 'html', targetSlug: 'css', type: 'PREREQUISITE', strength: 1.0 },
          { sourceSlug: 'css', targetSlug: 'javascript', type: 'PREREQUISITE', strength: 1.0 },
          {
            sourceSlug: 'javascript',
            targetSlug: 'git-github',
            type: 'PREREQUISITE',
            strength: 1.0,
          },
          { sourceSlug: 'git-github', targetSlug: 'react', type: 'PREREQUISITE', strength: 1.0 },
          { sourceSlug: 'react', targetSlug: 'nodejs', type: 'PREREQUISITE', strength: 1.0 },
          { sourceSlug: 'nodejs', targetSlug: 'express', type: 'PREREQUISITE', strength: 1.0 },
          { sourceSlug: 'express', targetSlug: 'database', type: 'PREREQUISITE', strength: 1.0 },
          {
            sourceSlug: 'database',
            targetSlug: 'authentication',
            type: 'PREREQUISITE',
            strength: 1.0,
          },
          {
            sourceSlug: 'authentication',
            targetSlug: 'deployment',
            type: 'PREREQUISITE',
            strength: 1.0,
          },
          {
            sourceSlug: 'deployment',
            targetSlug: 'full-stack-project',
            type: 'PREREQUISITE',
            strength: 1.0,
          },
        ],
      }
    }

    const slugPrefix = goal
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 15)

    return {
      summary: `Synthesized curriculum path for mastering ${goal}.`,
      skills: [
        {
          slug: `${slugPrefix}-foundations`,
          name: `${goal} Core Foundations`,
          description: `Primary conceptual building blocks and initial setup for ${goal}.`,
          domain,
          subject: goal,
          difficulty: 1,
          estimatedMinutes: 45,
          learningObjectives: ['Understand core terminology', 'Setup development workspace'],
        },
        {
          slug: `${slugPrefix}-intermediate`,
          name: `${goal} Architectural Patterns`,
          description: `Design patterns, best practices, and standard protocols in ${goal}.`,
          domain,
          subject: goal,
          difficulty: 2,
          estimatedMinutes: 60,
          learningObjectives: ['Implement modular patterns', 'Handle errors and edge cases'],
        },
        {
          slug: `${slugPrefix}-advanced`,
          name: `${goal} Production Systems & Optimization`,
          description: `High performance, reliability engineering, and advanced deployment strategies.`,
          domain,
          subject: goal,
          difficulty: 3,
          estimatedMinutes: 75,
          learningObjectives: ['Scale performance', 'Deploy to production environment'],
        },
      ],
      relationships: [
        {
          sourceSlug: `${slugPrefix}-foundations`,
          targetSlug: `${slugPrefix}-intermediate`,
          type: 'PREREQUISITE',
          strength: 1.0,
        },
        {
          sourceSlug: `${slugPrefix}-intermediate`,
          targetSlug: `${slugPrefix}-advanced`,
          type: 'PREREQUISITE',
          strength: 1.0,
        },
      ],
    }
  }
}
