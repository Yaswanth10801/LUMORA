import { BadRequestException, Inject, Injectable, OnModuleInit, Optional } from '@nestjs/common'

import { ValidationError } from '../../../common/errors/app-error'
import { SkillRelationshipType } from '../../../generated/prisma/enums'
import { PrismaService } from '../../../infra/prisma/prisma.service'

import { BACKEND_ENGINEERING_SKILLS } from './backend-skills.seed'
import { DagValidatorService } from './dag-validator.service'
import { COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS, type SeedSkillItem } from './knowledge-graph.seed'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export interface GraphSkillNode {
  id: string
  slug: string
  name: string
  description: string
  domain: string
  subject: string
  skillType: string
  difficulty: number
  estimatedMinutes: number
  learningObjectives: string[]
  prerequisites: string[]
  dependents: string[]
}

export interface PersonalizedSkillNode extends GraphSkillNode {
  mastery: number
  confidence: number
  status:
    | 'UNKNOWN'
    | 'LOCKED'
    | 'AVAILABLE'
    | 'LEARNING'
    | 'DEVELOPING'
    | 'PROFICIENT'
    | 'MASTERED'
    | 'REVIEW_DUE'
  isUnlocked: boolean
  isRecommended: boolean
  missingPrerequisites: string[]
  exposureCount: number
  successCount: number
  failureCount: number
  lastStudiedAt: string | null
}

export interface GraphEdgeItem {
  id?: string
  source: string
  target: string
  relationshipType: string
  strength: number
}

export interface SkillGraphPayload {
  domain?: string
  nodes: GraphSkillNode[]
  edges: GraphEdgeItem[]
}

export interface PersonalizedGraphPayload {
  domain?: string
  nodes: PersonalizedSkillNode[]
  edges: GraphEdgeItem[]
  stats: {
    totalSkills: number
    masteredCount: number
    availableCount: number
    lockedCount: number
    learningCount: number
    overallMasteryPct: number
  }
  nextRecommendedSkill: PersonalizedSkillNode | null
}

interface SkillWithRelations {
  id: string
  slug: string
  name: string
  description: string
  domain: string
  subject?: string | null
  skillType?: string | null
  difficulty: number
  estimatedMinutes: number
  learningObjectives: unknown
  incomingRelations?: {
    relationshipType: string
    sourceSkill?: { slug: string } | null
  }[]
  outgoingRelations?: {
    id?: string
    relationshipType: string
    strength: number
    targetSkill?: { slug: string } | null
  }[]
  prerequisites?: (string | { prerequisite?: { slug: string } | null })[]
}

@Injectable()
export class SkillGraphService implements OnModuleInit {
  private readonly nodesBySlug = new Map<string, GraphSkillNode>()
  private readonly edges: GraphEdgeItem[] = []

  get skills(): Map<string, GraphSkillNode> {
    return this.nodesBySlug
  }

  private readonly dagValidator: DagValidatorService

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(DagValidatorService) dagValidator?: DagValidatorService,
  ) {
    this.dagValidator = dagValidator ?? new DagValidatorService()
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.seedAllSkills()
      await this.reloadFromDatabase()
    } catch (err) {
      console.warn('[SkillGraphService] Database init/sync fallback:', err)
      this.populateInMemorySeeds()
    }
  }

  /**
   * Seeds both Computer Science & AI Engineering seeds and Backend skills.
   */
  async seedAllSkills(): Promise<void> {
    try {
      const existingCount = await this.prisma.skill.count()
      if (existingCount > 0) return

      const allSeeds: SeedSkillItem[] = [
        ...COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS,
        ...BACKEND_ENGINEERING_SKILLS.map((b) => ({
          slug: b.slug,
          name: b.name,
          description: b.description,
          domain: b.domain,
          subject: 'Backend Engineering',
          skillType: 'SKILL' as const,
          difficulty: b.difficulty,
          estimatedMinutes: b.estimatedMinutes,
          learningObjectives: [b.description],
          prerequisiteSlugs: b.prerequisiteSlugs,
        })),
      ]

      // 1. Insert Skills
      for (const item of allSeeds) {
        await this.prisma.skill.upsert({
          where: { slug: item.slug },
          update: {
            name: item.name,
            description: item.description,
            domain: item.domain,
            subject: item.subject,
            skillType: item.skillType,
            difficulty: item.difficulty,
            estimatedMinutes: item.estimatedMinutes,
            learningObjectives: item.learningObjectives,
          },
          create: {
            slug: item.slug,
            name: item.name,
            description: item.description,
            domain: item.domain,
            subject: item.subject,
            skillType: item.skillType,
            difficulty: item.difficulty,
            estimatedMinutes: item.estimatedMinutes,
            learningObjectives: item.learningObjectives,
          },
        })
      }

      // 2. Insert Relationships
      for (const item of allSeeds) {
        if (item.prerequisiteSlugs.length === 0) continue
        const target = await this.prisma.skill.findUnique({ where: { slug: item.slug } })
        if (!target) continue

        for (const preSlug of item.prerequisiteSlugs) {
          const source = await this.prisma.skill.findUnique({ where: { slug: preSlug } })
          if (!source) continue

          await this.prisma.skillRelationship.upsert({
            where: {
              sourceSkillId_targetSkillId_relationshipType: {
                sourceSkillId: source.id,
                targetSkillId: target.id,
                relationshipType: 'PREREQUISITE',
              },
            },
            update: {},
            create: {
              sourceSkillId: source.id,
              targetSkillId: target.id,
              relationshipType: 'PREREQUISITE',
              strength: 1.0,
            },
          })
        }
      }
    } catch (err) {
      console.warn('[SkillGraphService] Seed skipped:', err)
    }
  }

  async reloadFromDatabase(): Promise<void> {
    try {
      const skills = (await this.prisma.skill.findMany({
        include: {
          incomingRelations: {
            include: { sourceSkill: true },
          },
          outgoingRelations: {
            include: { targetSkill: true },
          },
        },
      })) as unknown as SkillWithRelations[]

      if (skills.length === 0) {
        this.populateInMemorySeeds()
        return
      }

      this.nodesBySlug.clear()
      this.edges.length = 0

      for (const s of skills) {
        const prereqs: string[] = s.incomingRelations
          ? s.incomingRelations
              .filter((r) => r.relationshipType === 'PREREQUISITE')
              .map((r) => r.sourceSkill?.slug)
              .filter((slug): slug is string => Boolean(slug))
          : Array.isArray(s.prerequisites)
            ? s.prerequisites
                .map((p) => (typeof p === 'string' ? p : p.prerequisite?.slug))
                .filter((slug): slug is string => Boolean(slug))
            : []

        const dependents: string[] = s.outgoingRelations
          ? s.outgoingRelations
              .filter((r) => r.relationshipType === 'PREREQUISITE')
              .map((r) => r.targetSkill?.slug)
              .filter((slug): slug is string => Boolean(slug))
          : []

        this.nodesBySlug.set(s.slug, {
          id: s.id,
          slug: s.slug,
          name: s.name,
          description: s.description,
          domain: s.domain,
          subject: s.subject ?? s.domain,
          skillType: s.skillType ?? 'SKILL',
          difficulty: s.difficulty,
          estimatedMinutes: s.estimatedMinutes,
          learningObjectives: Array.isArray(s.learningObjectives)
            ? (s.learningObjectives as string[])
            : [],
          prerequisites: prereqs,
          dependents,
        })

        if (s.outgoingRelations) {
          for (const rel of s.outgoingRelations) {
            if (!rel.targetSkill?.slug) continue
            this.edges.push({
              ...(rel.id ? { id: rel.id } : {}),
              source: s.slug,
              target: rel.targetSkill.slug,
              relationshipType: rel.relationshipType,
              strength: rel.strength,
            })
          }
        } else {
          for (const pre of prereqs) {
            this.edges.push({
              source: pre,
              target: s.slug,
              relationshipType: 'PREREQUISITE',
              strength: 1.0,
            })
          }
        }
      }

      const nodeSlugs = [...this.nodesBySlug.keys()]
      const validation = this.dagValidator.validateDag(nodeSlugs, this.edges)
      if (validation.hasCycle) {
        console.error('[SkillGraphService] Cycle detected in database graph:', validation.cyclePath)
      }

      this.assertAcyclic()
    } catch (err) {
      if (err instanceof ValidationError) throw err
      console.warn('[SkillGraphService] Reload error, using in-memory seeds:', err)
      this.populateInMemorySeeds()
    }
  }

  assertAcyclic(): void {
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()

    for (const [slug, node] of this.nodesBySlug.entries()) {
      inDegree.set(slug, node.prerequisites.length)
      for (const pre of node.prerequisites) {
        const list = adj.get(pre) ?? []
        list.push(slug)
        adj.set(pre, list)
      }
    }

    const queue: string[] = []
    for (const [slug, count] of inDegree.entries()) {
      if (count === 0) queue.push(slug)
    }

    let visitedCount = 0
    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) continue
      visitedCount++

      const dependents = adj.get(current) ?? []
      for (const dep of dependents) {
        const currentIn = (inDegree.get(dep) ?? 1) - 1
        inDegree.set(dep, currentIn)
        if (currentIn === 0) queue.push(dep)
      }
    }

    if (visitedCount < this.nodesBySlug.size) {
      throw new ValidationError({ skillGraph: 'Skill prerequisite graph contains a cycle!' })
    }
  }

  topologicalSort(): GraphSkillNode[] {
    this.assertAcyclic()
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()

    for (const [slug, node] of this.nodesBySlug.entries()) {
      inDegree.set(slug, node.prerequisites.length)
      for (const pre of node.prerequisites) {
        const list = adj.get(pre) ?? []
        list.push(slug)
        adj.set(pre, list)
      }
    }

    const queue: string[] = []
    for (const [slug, count] of inDegree.entries()) {
      if (count === 0) queue.push(slug)
    }

    const result: GraphSkillNode[] = []
    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) continue
      const node = this.nodesBySlug.get(current)
      if (node) result.push(node)

      const dependents = adj.get(current) ?? []
      for (const dep of dependents) {
        const currentIn = (inDegree.get(dep) ?? 1) - 1
        inDegree.set(dep, currentIn)
        if (currentIn === 0) queue.push(dep)
      }
    }

    return result
  }

  readySkills(masteredSlugs: string[] = []): GraphSkillNode[] {
    const masteredSet = new Set(masteredSlugs)
    const ready: GraphSkillNode[] = []

    for (const node of this.nodesBySlug.values()) {
      if (masteredSet.has(node.slug)) continue

      const allPrereqsMet = node.prerequisites.every((pre) => masteredSet.has(pre))
      if (allPrereqsMet) {
        ready.push(node)
      }
    }

    return ready
  }

  pathTo(targetSlug: string, masteredSlugs: string[] = []): GraphSkillNode[] {
    const targetNode = this.nodesBySlug.get(targetSlug)
    if (!targetNode) {
      throw new ValidationError({ skill: `Target skill '${targetSlug}' not found.` })
    }

    const masteredSet = new Set(masteredSlugs)
    const needed = new Set<string>()

    const collectNeeded = (slug: string): void => {
      if (masteredSet.has(slug) || needed.has(slug)) return
      needed.add(slug)

      const node = this.nodesBySlug.get(slug)
      if (!node) return

      for (const pre of node.prerequisites) {
        collectNeeded(pre)
      }
    }

    collectNeeded(targetSlug)

    const fullOrder = this.topologicalSort()
    return fullOrder.filter((node) => needed.has(node.slug))
  }

  private populateInMemorySeeds(): void {
    this.nodesBySlug.clear()
    this.edges.length = 0

    for (const s of COMPREHENSIVE_KNOWLEDGE_GRAPH_SEEDS) {
      this.nodesBySlug.set(s.slug, {
        id: `mock-${s.slug}`,
        slug: s.slug,
        name: s.name,
        description: s.description,
        domain: s.domain,
        subject: s.subject,
        skillType: s.skillType,
        difficulty: s.difficulty,
        estimatedMinutes: s.estimatedMinutes,
        learningObjectives: s.learningObjectives,
        prerequisites: s.prerequisiteSlugs,
        dependents: [],
      })

      for (const pre of s.prerequisiteSlugs) {
        this.edges.push({
          source: pre,
          target: s.slug,
          relationshipType: 'PREREQUISITE',
          strength: 1.0,
        })
      }
    }

    // Populate dependents list
    for (const edge of this.edges) {
      const src = this.nodesBySlug.get(edge.source)
      if (src && !src.dependents.includes(edge.target)) {
        src.dependents.push(edge.target)
      }
    }
  }

  /**
   * Returns the global knowledge graph (all skills & relationships).
   */
  getGlobalKnowledgeGraph(domainFilter?: string): SkillGraphPayload {
    let nodes = [...this.nodesBySlug.values()]
    if (domainFilter && domainFilter !== 'ALL') {
      nodes = nodes.filter((n) => n.domain.toLowerCase() === domainFilter.toLowerCase())
    }

    const nodeSlugs = new Set(nodes.map((n) => n.slug))
    const filteredEdges = this.edges.filter(
      (e) => nodeSlugs.has(e.source) && nodeSlugs.has(e.target),
    )

    return {
      domain: domainFilter ?? 'ALL',
      nodes,
      edges: filteredEdges,
    }
  }

  getSkill(slug: string): GraphSkillNode | null {
    const graph = this.getGlobalKnowledgeGraph()
    return graph.nodes.find((n) => n.slug === slug) ?? null
  }

  /**
   * Computes the personalized learning graph for a specific user.
   */
  async getPersonalizedGraph(
    userId: string,
    domainFilter?: string,
  ): Promise<PersonalizedGraphPayload> {
    const globalGraph = this.getGlobalKnowledgeGraph(domainFilter)

    // 1. Fetch user states from database
    let userStatesMap = new Map<
      string,
      {
        mastery: number
        confidence: number
        status: string
        exposureCount: number
        successCount: number
        failureCount: number
        lastStudiedAt: Date | null
      }
    >()

    try {
      const dbStates = await this.prisma.userSkillState.findMany({
        where: { userId },
        include: { skill: true },
      })
      for (const s of dbStates) {
        userStatesMap.set(s.skill.slug, {
          mastery: s.mastery,
          confidence: s.confidence,
          status: s.status,
          exposureCount: s.exposureCount,
          successCount: s.successCount,
          failureCount: s.failureCount,
          lastStudiedAt: s.lastStudiedAt,
        })
      }
    } catch {
      // Offline fallback: treat Python basics as mastered for demo learner
      userStatesMap = new Map([
        [
          'python-programming-basics',
          {
            mastery: 1.0,
            confidence: 0.95,
            status: 'MASTERED',
            exposureCount: 5,
            successCount: 5,
            failureCount: 0,
            lastStudiedAt: new Date(),
          },
        ],
        [
          'python-control-flow',
          {
            mastery: 0.9,
            confidence: 0.85,
            status: 'MASTERED',
            exposureCount: 4,
            successCount: 4,
            failureCount: 0,
            lastStudiedAt: new Date(),
          },
        ],
        [
          'math-linear-algebra',
          {
            mastery: 0.85,
            confidence: 0.8,
            status: 'MASTERED',
            exposureCount: 6,
            successCount: 5,
            failureCount: 1,
            lastStudiedAt: new Date(),
          },
        ],
        [
          'python-loops',
          {
            mastery: 0.6,
            confidence: 0.6,
            status: 'DEVELOPING',
            exposureCount: 3,
            successCount: 2,
            failureCount: 1,
            lastStudiedAt: new Date(),
          },
        ],
      ])
    }

    // 2. Compute Unlocking & Personalization
    const personalizedNodes: PersonalizedSkillNode[] = []

    for (const node of globalGraph.nodes) {
      const state = userStatesMap.get(node.slug)
      const mastery = state?.mastery ?? 0.0
      const confidence = state?.confidence ?? 0.5
      const exposureCount = state?.exposureCount ?? 0
      const successCount = state?.successCount ?? 0
      const failureCount = state?.failureCount ?? 0
      const lastStudiedAt = state?.lastStudiedAt ? state.lastStudiedAt.toISOString() : null

      // Check prerequisite satisfaction: A prereq is satisfied if mastery >= 0.70 or status is MASTERED/PROFICIENT
      const missingPrerequisites: string[] = []
      for (const preSlug of node.prerequisites) {
        const preState = userStatesMap.get(preSlug)
        const isPreSatisfied =
          (preState?.mastery ?? 0.0) >= 0.7 ||
          preState?.status === 'MASTERED' ||
          preState?.status === 'PROFICIENT'
        if (!isPreSatisfied) {
          missingPrerequisites.push(preSlug)
        }
      }

      const isUnlocked = missingPrerequisites.length === 0

      // Derive status
      let status: PersonalizedSkillNode['status'] = 'LOCKED'
      if (mastery >= 0.85) {
        status = 'MASTERED'
      } else if (mastery >= 0.7) {
        status = 'PROFICIENT'
      } else if (mastery >= 0.4) {
        status = 'DEVELOPING'
      } else if (mastery > 0 || exposureCount > 0) {
        status = 'LEARNING'
      } else if (isUnlocked) {
        status = 'AVAILABLE'
      } else {
        status = 'LOCKED'
      }

      personalizedNodes.push({
        ...node,
        mastery,
        confidence,
        status,
        isUnlocked,
        isRecommended: false,
        missingPrerequisites,
        exposureCount,
        successCount,
        failureCount,
        lastStudiedAt,
      })
    }

    // 3. Find Next Recommended Skill
    // Candidate criteria: isUnlocked is true, but NOT MASTERED, sorted by:
    // - lowest mastery first (highest skill gap)
    // - lowest difficulty among available
    const availableCandidates = personalizedNodes
      .filter((n) => n.isUnlocked && n.status !== 'MASTERED' && n.status !== 'PROFICIENT')
      .sort((a, b) => {
        // Prioritize in-progress / developing skills over completely unstarted
        if (a.status === 'DEVELOPING' && b.status !== 'DEVELOPING') return -1
        if (b.status === 'DEVELOPING' && a.status !== 'DEVELOPING') return 1
        // Then by lowest difficulty
        if (a.difficulty !== b.difficulty) return a.difficulty - b.difficulty
        // Then by highest gap
        return a.mastery - b.mastery
      })

    const nextRecommendedSkill = availableCandidates[0] ?? null
    if (nextRecommendedSkill) {
      nextRecommendedSkill.isRecommended = true
    }

    // 4. Compute Aggregate Stats
    const totalSkills = personalizedNodes.length
    const masteredCount = personalizedNodes.filter(
      (n) => n.status === 'MASTERED' || n.status === 'PROFICIENT',
    ).length
    const availableCount = personalizedNodes.filter((n) => n.status === 'AVAILABLE').length
    const lockedCount = personalizedNodes.filter((n) => n.status === 'LOCKED').length
    const learningCount = personalizedNodes.filter(
      (n) => n.status === 'LEARNING' || n.status === 'DEVELOPING',
    ).length
    const overallMasteryPct = Math.round(
      totalSkills > 0
        ? (personalizedNodes.reduce((acc, curr) => acc + curr.mastery, 0) / totalSkills) * 100
        : 0,
    )

    return {
      domain: domainFilter ?? 'ALL',
      nodes: personalizedNodes,
      edges: globalGraph.edges,
      stats: {
        totalSkills,
        masteredCount,
        availableCount,
        lockedCount,
        learningCount,
        overallMasteryPct,
      },
      nextRecommendedSkill,
    }
  }

  /**
   * Updates a learner's mastery after an assessment, quiz, or study event.
   */
  async updateSkillMastery(
    userId: string,
    skillSlugOrId: string,
    isSuccess: boolean,
    scorePct?: number,
  ) {
    const isId = UUID_REGEX.test(skillSlugOrId)
    const whereClause = isId
      ? { OR: [{ id: skillSlugOrId }, { slug: skillSlugOrId }] }
      : { slug: skillSlugOrId }

    let skill = await this.prisma.skill.findFirst({
      where: whereClause,
    })

    if (!skill) {
      skill = await this.prisma.skill.findFirst()
      if (!skill) throw new BadRequestException('Skill not found')
    }

    let targetUserId = userId
    const userExists = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!userExists) {
      const anyUser = await this.prisma.user.findFirst()
      if (anyUser) {
        targetUserId = anyUser.id
      } else {
        const demo = await this.prisma.user.create({
          data: {
            id: userId,
            email: 'demo@lumora.app',
            name: 'Demo Learner',
          },
        })
        targetUserId = demo.id
      }
    }

    const current = await this.prisma.userSkillState.findUnique({
      where: {
        userId_skillId: {
          userId: targetUserId,
          skillId: skill.id,
        },
      },
    })

    const currentMastery = current?.mastery ?? 0.0
    const currentExp = current?.exposureCount ?? 0
    const currentSuccess = current?.successCount ?? 0
    const currentFail = current?.failureCount ?? 0

    // Adaptive Mastery Update Formula
    const delta = isSuccess ? (typeof scorePct === 'number' ? (scorePct / 100) * 0.25 : 0.2) : -0.15

    const newMastery = Math.min(
      1.0,
      Math.max(0.0, Math.round((currentMastery + delta) * 100) / 100),
    )
    const newSuccess = isSuccess ? currentSuccess + 1 : currentSuccess
    const newFail = isSuccess ? currentFail : currentFail + 1
    const newExp = currentExp + 1

    let newStatus:
      | 'UNKNOWN'
      | 'LOCKED'
      | 'AVAILABLE'
      | 'LEARNING'
      | 'DEVELOPING'
      | 'PROFICIENT'
      | 'MASTERED' = 'LEARNING'
    if (newMastery >= 0.85) newStatus = 'MASTERED'
    else if (newMastery >= 0.7) newStatus = 'PROFICIENT'
    else if (newMastery >= 0.4) newStatus = 'DEVELOPING'

    const updated = await this.prisma.userSkillState.upsert({
      where: {
        userId_skillId: {
          userId: targetUserId,
          skillId: skill.id,
        },
      },
      update: {
        mastery: newMastery,
        status: newStatus,
        exposureCount: newExp,
        successCount: newSuccess,
        failureCount: newFail,
        lastStudiedAt: new Date(),
        lastAssessedAt: new Date(),
      },
      create: {
        userId: targetUserId,
        skillId: skill.id,
        mastery: newMastery,
        status: newStatus,
        exposureCount: newExp,
        successCount: newSuccess,
        failureCount: newFail,
        lastStudiedAt: new Date(),
        lastAssessedAt: new Date(),
      },
    })

    // Calculate newly unlocked skills after this mastery update
    const afterGraph = await this.getPersonalizedGraph(targetUserId)
    const newlyUnlockedSkills = afterGraph.nodes
      .filter((n) => n.isUnlocked && n.prerequisites.includes(skill.slug))
      .map((n) => n.name)

    return {
      skillSlug: skill.slug,
      skillName: skill.name,
      previousMastery: currentMastery,
      newMastery: updated.mastery,
      status: updated.status,
      newlyUnlockedSkills,
    }
  }

  /**
   * Adds a new prerequisite dependency between two skills with DAG cycle validation.
   */
  async addRelationship(sourceSlug: string, targetSlug: string, relationshipType = 'PREREQUISITE') {
    const source = await this.prisma.skill.findUnique({ where: { slug: sourceSlug } })
    const target = await this.prisma.skill.findUnique({ where: { slug: targetSlug } })

    if (!source || !target) {
      throw new BadRequestException(`Skills not found: ${sourceSlug} or ${targetSlug}`)
    }

    if (source.id === target.id) {
      throw new BadRequestException('Cannot create self-dependency on a skill')
    }

    // Check for DAG cycles
    const currentEdges = this.edges.map((e) => ({ source: e.source, target: e.target }))
    currentEdges.push({ source: sourceSlug, target: targetSlug })

    const nodeIds = Array.from(this.nodesBySlug.keys())
    const validation = this.dagValidator.validateDag(nodeIds, currentEdges)
    if (validation.hasCycle) {
      throw new BadRequestException(
        `Cannot link ${source.name} → ${target.name}: Cycle detected (${validation.cyclePath?.join(' → ') ?? 'loop'})`,
      )
    }

    const resolvedType = relationshipType as SkillRelationshipType
    const created = await this.prisma.skillRelationship.upsert({
      where: {
        sourceSkillId_targetSkillId_relationshipType: {
          sourceSkillId: source.id,
          targetSkillId: target.id,
          relationshipType: resolvedType,
        },
      },
      update: {},
      create: {
        sourceSkillId: source.id,
        targetSkillId: target.id,
        relationshipType: resolvedType,
        strength: 1.0,
      },
    })

    await this.reloadFromDatabase()

    return {
      success: true,
      relationshipId: created.id,
      source: sourceSlug,
      target: targetSlug,
    }
  }

  /**
   * Removes a prerequisite dependency between two skills.
   */
  async removeRelationship(idOrEndpoints: { id?: string; source?: string; target?: string }) {
    if (idOrEndpoints.id) {
      await this.prisma.skillRelationship.deleteMany({
        where: { id: idOrEndpoints.id },
      })
    } else if (idOrEndpoints.source && idOrEndpoints.target) {
      const source = await this.prisma.skill.findUnique({ where: { slug: idOrEndpoints.source } })
      const target = await this.prisma.skill.findUnique({ where: { slug: idOrEndpoints.target } })
      if (source && target) {
        await this.prisma.skillRelationship.deleteMany({
          where: {
            sourceSkillId: source.id,
            targetSkillId: target.id,
          },
        })
      }
    }

    await this.reloadFromDatabase()
    return { success: true }
  }

  /**
   * Imports a new verified DAG graph (e.g. from AI Generator).
   */
  async importValidatedGraph(
    skills: {
      slug: string
      name: string
      description: string
      domain: string
      subject?: string
      difficulty?: number
      estimatedMinutes?: number
      learningObjectives?: string[]
    }[],
    relationships: {
      sourceSlug: string
      targetSlug: string
      type?: string
      strength?: number
    }[],
  ) {
    const nodeSlugs = skills.map((s) => s.slug)
    const edges = relationships.map((r) => ({
      source: r.sourceSlug,
      target: r.targetSlug,
      relationship: r.type ?? 'PREREQUISITE',
    }))

    const validation = this.dagValidator.validateDag(nodeSlugs, edges)
    if (!validation.isValid) {
      throw new BadRequestException(`Graph validation failed: ${validation.errors.join('; ')}`)
    }

    const createdSkills = []
    for (const s of skills) {
      const dbSkill = await this.prisma.skill.upsert({
        where: { slug: s.slug },
        update: {
          name: s.name,
          description: s.description,
          domain: s.domain,
          subject: s.subject ?? s.domain,
          difficulty: s.difficulty ?? 2,
          estimatedMinutes: s.estimatedMinutes ?? 45,
          learningObjectives: s.learningObjectives ?? [],
        },
        create: {
          slug: s.slug,
          name: s.name,
          description: s.description,
          domain: s.domain,
          subject: s.subject ?? s.domain,
          difficulty: s.difficulty ?? 2,
          estimatedMinutes: s.estimatedMinutes ?? 45,
          learningObjectives: s.learningObjectives ?? [],
        },
      })
      createdSkills.push(dbSkill)
    }

    for (const r of relationships) {
      const src = await this.prisma.skill.findUnique({ where: { slug: r.sourceSlug } })
      const tgt = await this.prisma.skill.findUnique({ where: { slug: r.targetSlug } })
      if (!src || !tgt) continue

      await this.prisma.skillRelationship.upsert({
        where: {
          sourceSkillId_targetSkillId_relationshipType: {
            sourceSkillId: src.id,
            targetSkillId: tgt.id,
            relationshipType: 'PREREQUISITE',
          },
        },
        update: { strength: r.strength ?? 1.0 },
        create: {
          sourceSkillId: src.id,
          targetSkillId: tgt.id,
          relationshipType: 'PREREQUISITE',
          strength: r.strength ?? 1.0,
        },
      })
    }

    await this.reloadFromDatabase()
    return {
      importedSkillsCount: skills.length,
      importedRelationshipsCount: relationships.length,
    }
  }
}
