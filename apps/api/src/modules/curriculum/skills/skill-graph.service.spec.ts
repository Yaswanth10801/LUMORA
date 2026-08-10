import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ValidationError } from '../../../common/errors/app-error'

import { BACKEND_ENGINEERING_SKILLS } from './backend-skills.seed'
import { SkillGraphService } from './skill-graph.service'

import type { PrismaService } from '../../../infra/prisma/prisma.service'

interface DbSkillMock {
  id: string
  slug: string
  name: string
  description: string
  domain: string
  difficulty: number
  estimatedMinutes: number
  prerequisites: { prerequisite: { slug: string } }[]
}

describe('SkillGraphService', () => {
  let service: SkillGraphService

  beforeEach(async () => {
    const dbSkills: DbSkillMock[] = BACKEND_ENGINEERING_SKILLS.map((s, idx) => ({
      id: `skill-${String(idx + 1)}`,
      slug: s.slug,
      name: s.name,
      description: s.description,
      domain: s.domain,
      difficulty: s.difficulty,
      estimatedMinutes: s.estimatedMinutes,
      prerequisites: s.prerequisiteSlugs.map((pSlug) => ({
        prerequisite: { slug: pSlug },
      })),
    }))

    const mockPrisma = {
      skill: {
        count: vi.fn().mockResolvedValue(dbSkills.length),
        findMany: vi.fn().mockResolvedValue(dbSkills),
        upsert: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn().mockImplementation(({ where }: { where: { slug: string } }) => {
          const found = dbSkills.find((s) => s.slug === where.slug)
          return Promise.resolve(found ?? null)
        }),
      },
      skillPrerequisite: {
        upsert: vi.fn().mockResolvedValue({}),
      },
    }

    service = new SkillGraphService(mockPrisma as unknown as PrismaService)
    await service.reloadFromDatabase()
  })

  it('verifies that the seed prerequisite graph is strictly acyclic', () => {
    expect(() => {
      service.assertAcyclic()
    }).not.toThrow()
  })

  it('performs topological sort ensuring all prerequisites come before dependents', () => {
    const sorted = service.topologicalSort()
    expect(sorted.length).toBeGreaterThan(0)

    const indexMap = new Map<string, number>()
    sorted.forEach((node, idx) => {
      indexMap.set(node.slug, idx)
    })

    for (const node of sorted) {
      const nodeIndex = indexMap.get(node.slug) ?? 0
      for (const pre of node.prerequisites) {
        const preIndex = indexMap.get(pre) ?? 0
        expect(preIndex).toBeLessThan(nodeIndex)
      }
    }
  })

  it('returns ready skills for a learner given mastered skills', () => {
    const ready = service.readySkills([])
    ready.forEach((node) => {
      expect(node.prerequisites).toHaveLength(0)
    })
  })

  it('computes shortest path to target skill', () => {
    const path = service.pathTo('net-http-2-multiplexing', [])
    expect(path.length).toBeGreaterThan(0)
    expect(path[path.length - 1]?.slug).toBe('net-http-2-multiplexing')
  })

  it('fails cycle check if a circular dependency is introduced', () => {
    const skillsMap = (service as unknown as { skills: Map<string, unknown> }).skills
    skillsMap.set('skill-a', {
      id: 'a',
      slug: 'skill-a',
      name: 'Skill A',
      description: 'A',
      domain: 'Test',
      difficulty: 1,
      estimatedMinutes: 10,
      prerequisites: ['skill-b'],
    })
    skillsMap.set('skill-b', {
      id: 'b',
      slug: 'skill-b',
      name: 'Skill B',
      description: 'B',
      domain: 'Test',
      difficulty: 1,
      estimatedMinutes: 10,
      prerequisites: ['skill-a'],
    })

    expect(() => {
      service.assertAcyclic()
    }).toThrow(ValidationError)
  })
})
