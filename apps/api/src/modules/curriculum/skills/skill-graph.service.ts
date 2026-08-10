import { Injectable, OnModuleInit } from '@nestjs/common'

import { ValidationError } from '../../../common/errors/app-error'
import { PrismaService } from '../../../infra/prisma/prisma.service'

import { BACKEND_ENGINEERING_SKILLS } from './backend-skills.seed'

export interface SkillNode {
  id: string
  slug: string
  name: string
  description: string
  domain: string
  difficulty: number
  estimatedMinutes: number
  prerequisites: string[]
}

@Injectable()
export class SkillGraphService implements OnModuleInit {
  private readonly skills = new Map<string, SkillNode>()

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.seedBackendSkillsIfEmpty()
    await this.reloadFromDatabase()
  }

  async seedBackendSkillsIfEmpty(): Promise<void> {
    const count = await this.prisma.skill.count()
    if (count > 0) return

    for (const item of BACKEND_ENGINEERING_SKILLS) {
      await this.prisma.skill.upsert({
        where: { slug: item.slug },
        update: {
          name: item.name,
          description: item.description,
          domain: item.domain,
          difficulty: item.difficulty,
          estimatedMinutes: item.estimatedMinutes,
        },
        create: {
          slug: item.slug,
          name: item.name,
          description: item.description,
          domain: item.domain,
          difficulty: item.difficulty,
          estimatedMinutes: item.estimatedMinutes,
        },
      })
    }

    for (const item of BACKEND_ENGINEERING_SKILLS) {
      if (item.prerequisiteSlugs.length === 0) continue

      const currentSkill = await this.prisma.skill.findUnique({ where: { slug: item.slug } })
      if (!currentSkill) continue

      for (const preSlug of item.prerequisiteSlugs) {
        const preSkill = await this.prisma.skill.findUnique({ where: { slug: preSlug } })
        if (!preSkill) continue

        await this.prisma.skillPrerequisite.upsert({
          where: {
            skillId_prerequisiteId: {
              skillId: currentSkill.id,
              prerequisiteId: preSkill.id,
            },
          },
          update: {},
          create: {
            skillId: currentSkill.id,
            prerequisiteId: preSkill.id,
          },
        })
      }
    }
  }

  async reloadFromDatabase(): Promise<void> {
    const dbSkills = await this.prisma.skill.findMany({
      include: {
        prerequisites: {
          include: {
            prerequisite: true,
          },
        },
      },
    })

    this.skills.clear()

    for (const skill of dbSkills) {
      this.skills.set(skill.slug, {
        id: skill.id,
        slug: skill.slug,
        name: skill.name,
        description: skill.description,
        domain: skill.domain,
        difficulty: skill.difficulty,
        estimatedMinutes: skill.estimatedMinutes,
        prerequisites: skill.prerequisites.map((p) => p.prerequisite.slug),
      })
    }

    this.assertAcyclic()
  }

  getAllSkills(): SkillNode[] {
    return [...this.skills.values()]
  }

  getSkill(slug: string): SkillNode | undefined {
    return this.skills.get(slug)
  }

  assertAcyclic(): void {
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()

    for (const [slug, node] of this.skills.entries()) {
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

    if (visitedCount < this.skills.size) {
      throw new ValidationError({ skillGraph: 'Skill prerequisite graph contains a cycle!' })
    }
  }

  topologicalSort(): SkillNode[] {
    this.assertAcyclic()
    const inDegree = new Map<string, number>()
    const adj = new Map<string, string[]>()

    for (const [slug, node] of this.skills.entries()) {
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

    const result: SkillNode[] = []
    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) continue
      const node = this.skills.get(current)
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

  readySkills(masteredSlugs: string[]): SkillNode[] {
    const masteredSet = new Set(masteredSlugs)
    const ready: SkillNode[] = []

    for (const node of this.skills.values()) {
      if (masteredSet.has(node.slug)) continue

      const allPrereqsMet = node.prerequisites.every((pre) => masteredSet.has(pre))
      if (allPrereqsMet) {
        ready.push(node)
      }
    }

    return ready
  }

  pathTo(targetSlug: string, masteredSlugs: string[]): SkillNode[] {
    const targetNode = this.skills.get(targetSlug)
    if (!targetNode) {
      throw new ValidationError({ skill: `Target skill '${targetSlug}' not found.` })
    }

    const masteredSet = new Set(masteredSlugs)
    const needed = new Set<string>()

    const collectNeeded = (slug: string): void => {
      if (masteredSet.has(slug) || needed.has(slug)) return
      needed.add(slug)

      const node = this.skills.get(slug)
      if (!node) return

      for (const pre of node.prerequisites) {
        collectNeeded(pre)
      }
    }

    collectNeeded(targetSlug)

    const fullOrder = this.topologicalSort()
    return fullOrder.filter((node) => needed.has(node.slug))
  }
}
