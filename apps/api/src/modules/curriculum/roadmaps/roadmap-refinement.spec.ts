import { describe, expect, it, vi } from 'vitest'

import { RoadmapService } from './roadmap.service'

import type { AuthenticatedUser } from '../../../common/authenticated-request'

type RoadmapServiceDeps = ConstructorParameters<typeof RoadmapService>

interface MockProgressData {
  userId: string
  status: string
  [key: string]: unknown
}

interface MockModuleItemData {
  skillSlug: string
  title: string
  isCompleted: boolean
}

interface MockModuleData {
  isCompleted?: boolean
  isUnlocked?: boolean
  items?: {
    create?: MockModuleItemData[]
  }
  [key: string]: unknown
}

interface MockRoadmapUpdateData {
  prerequisites: string
  [key: string]: unknown
}

function createRoadmapService(prisma: unknown): RoadmapService {
  const empty = {} as unknown
  return new RoadmapService(
    prisma as RoadmapServiceDeps[0],
    empty as RoadmapServiceDeps[1],
    empty as RoadmapServiceDeps[2],
    empty as RoadmapServiceDeps[3],
    empty as RoadmapServiceDeps[4],
    empty as RoadmapServiceDeps[5],
    empty as RoadmapServiceDeps[6],
    empty as RoadmapServiceDeps[7],
    empty as RoadmapServiceDeps[8],
    empty as RoadmapServiceDeps[9],
    empty as RoadmapServiceDeps[10],
  )
}

describe('Roadmap Refinement & Safe Atomic Replacement', () => {
  it('preserves completed items and cascades unlock state when AI model replaces fallback modules', async () => {
    // Mock database state
    const existingProgress = [
      {
        userId: 'user-1',
        roadmapId: 'rm-1',
        learningItemId: 'item-old-1',
        status: 'COMPLETED',
        progressPct: 100,
        progressPercent: 100,
        learningItem: {
          id: 'item-old-1',
          skillSlug: 'linux-permissions',
          title: 'Linux Permissions Lab',
        },
      },
    ]

    const createdModules: MockModuleData[] = []
    const createdProgress: MockProgressData[] = []
    let updatedRoadmapMeta: MockRoadmapUpdateData | null = null

    const mockPrisma = {
      $transaction: vi.fn(async <T>(cb: (tx: unknown) => Promise<T>): Promise<T> => {
        const tx = {
          progressRecord: {
            findMany: vi.fn().mockResolvedValue(existingProgress),
            create: vi.fn().mockImplementation((args: { data: MockProgressData }) => {
              createdProgress.push(args.data)
              return Promise.resolve({ id: `prog-${String(createdProgress.length)}`, ...args.data })
            }),
          },
          roadmapModule: {
            deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
            create: vi.fn().mockImplementation((args: { data: MockModuleData }) => {
              createdModules.push(args.data)
              return Promise.resolve({ id: `mod-${String(createdModules.length)}`, ...args.data })
            }),
          },
          learningItem: {
            findMany: vi.fn().mockImplementation(() => {
              // Return new items created in the modules
              return Promise.resolve(
                createdModules.flatMap((m) =>
                  (m.items?.create ?? []).map((it, idx) => ({
                    id: `new-item-${String(idx + 1)}`,
                    skillSlug: it.skillSlug,
                    title: it.title,
                    isCompleted: it.isCompleted,
                  })),
                ),
              )
            }),
          },
          roadmap: {
            update: vi.fn().mockImplementation((args: { data: MockRoadmapUpdateData }) => {
              updatedRoadmapMeta = args.data
              return Promise.resolve({ id: 'rm-1', ...args.data })
            }),
          },
        }
        return cb(tx)
      }),
    }

    const service = createRoadmapService(mockPrisma)

    const newAiModules = [
      {
        title: 'Phase 1 • Linux Core System Security',
        description: 'Comprehensive Linux security architecture.',
        orderIndex: 1,
        items: [
          {
            title: 'Linux Permissions Lab',
            type: 'EXERCISE' as const,
            estMinutes: 30,
            skillSlug: 'linux-permissions',
            isRequired: true,
            primaryResourceId: null,
          },
        ],
      },
      {
        title: 'Phase 2 • Network Vulnerability Assessment',
        description: 'Active port scanning and service detection.',
        orderIndex: 2,
        items: [
          {
            title: 'Nmap Scanning Lab',
            type: 'EXERCISE' as const,
            estMinutes: 45,
            skillSlug: 'nmap-scanning',
            isRequired: true,
            primaryResourceId: null,
          },
        ],
      },
    ]

    await service.replaceRoadmapModules(
      'rm-1',
      'user-1',
      'Ethical Hacking AI Curriculum',
      15.0,
      [],
      newAiModules,
    )

    // 1. Old modules were deleted
    expect(mockPrisma.$transaction).toHaveBeenCalled()

    // 2. New modules were created
    expect(createdModules.length).toBe(2)

    // 3. Module 1 item matching previously completed skill slug is marked completed
    expect(createdModules[0]?.items?.create?.[0]?.isCompleted).toBe(true)
    // Module 1 itself is marked completed since all required items are complete
    expect(createdModules[0]?.isCompleted).toBe(true)

    // 4. Module 2 was automatically unlocked because Module 1 was completed!
    expect(createdModules[1]?.isUnlocked).toBe(true)

    // 5. User progress record was restored for the new learning item
    expect(createdProgress.length).toBe(1)
    expect(createdProgress[0]?.userId).toBe('user-1')
    expect(createdProgress[0]?.status).toBe('COMPLETED')

    // 6. Roadmap root prerequisites metadata marked isFallback: false
    expect(updatedRoadmapMeta).not.toBeNull()
    const rawPrerequisites =
      (updatedRoadmapMeta as MockRoadmapUpdateData | null)?.prerequisites ?? '{}'
    const meta = JSON.parse(rawPrerequisites) as { isFallback?: boolean; upgradedAt?: string }
    expect(meta.isFallback).toBe(false)
    expect(meta.upgradedAt).toBeDefined()
  })

  it('triggerManualRefine schedules background refinement if roadmap is currently fallback', async () => {
    const user = {
      id: 'user-1',
      email: 'test@lumora.app',
      role: 'LEARNER',
    } as unknown as AuthenticatedUser

    const mockRoadmap = {
      id: 'rm-fallback-1',
      userId: 'user-1',
      goalId: 'goal-1',
      durationWeeks: 12,
      prerequisites: JSON.stringify({ isFallback: true }),
      goal: { hoursPerWeek: 10 },
    }

    const mockPrisma = {
      roadmap: {
        findUnique: vi.fn().mockResolvedValue(mockRoadmap),
      },
    }

    const service = createRoadmapService(mockPrisma)

    const scheduleSpy = vi
      .spyOn(service, 'scheduleRoadmapRefinement')
      .mockImplementation(() => undefined)

    const res = await service.triggerManualRefine(user, 'rm-fallback-1')
    expect(res.status).toBe('REFINEMENT_IN_PROGRESS')
    expect(scheduleSpy).toHaveBeenCalledWith('rm-fallback-1', user, 'goal-1', 12, 10)
  })

  it('triggerManualRefine returns ALREADY_AI_GENERATED if roadmap is already upgraded', async () => {
    const user = {
      id: 'user-1',
      email: 'test@lumora.app',
      role: 'LEARNER',
    } as unknown as AuthenticatedUser

    const mockRoadmap = {
      id: 'rm-ai-1',
      userId: 'user-1',
      goalId: 'goal-1',
      durationWeeks: 12,
      prerequisites: JSON.stringify({ isFallback: false }),
      goal: { hoursPerWeek: 10 },
    }

    const mockPrisma = {
      roadmap: {
        findUnique: vi.fn().mockResolvedValue(mockRoadmap),
      },
    }

    const service = createRoadmapService(mockPrisma)

    const scheduleSpy = vi
      .spyOn(service, 'scheduleRoadmapRefinement')
      .mockImplementation(() => undefined)

    const res = await service.triggerManualRefine(user, 'rm-ai-1')
    expect(res.status).toBe('ALREADY_AI_GENERATED')
    expect(scheduleSpy).not.toHaveBeenCalled()
  })

  it('triggerManualRefine rejects a roadmap owned by another user', async () => {
    const otherUser = {
      id: 'user-2',
      email: 'other@lumora.app',
      role: 'LEARNER',
    } as unknown as AuthenticatedUser

    const mockPrisma = {
      roadmap: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'rm-fallback-1',
          userId: 'user-1',
          goalId: 'goal-1',
          durationWeeks: 12,
          prerequisites: JSON.stringify({ isFallback: true }),
          goal: { hoursPerWeek: 10 },
        }),
      },
    }

    const service = createRoadmapService(mockPrisma)
    await expect(service.triggerManualRefine(otherUser, 'rm-fallback-1')).rejects.toThrow(
      "We couldn't find that roadmap.",
    )
  })
})
