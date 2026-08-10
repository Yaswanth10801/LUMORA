import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type PrismaService } from '../../../infra/prisma/prisma.service'

import { ResourceRankingService, type RankingCandidate } from './resource-ranking.service'

describe('ResourceRankingService', () => {
  let service: ResourceRankingService
  let mockPrisma: {
    resource: {
      updateMany: ReturnType<typeof vi.fn>
    }
  }

  beforeEach(() => {
    mockPrisma = {
      resource: {
        updateMany: vi.fn().mockImplementation(() => Promise.resolve({ count: 1 })),
      },
    }

    service = new ResourceRankingService(mockPrisma as unknown as PrismaService)
  })

  it('calculates domain volatility half-life correctly', () => {
    expect(service.getDomainHalfLifeYears('Frontend Engineering')).toBe(1.5)
    expect(service.getDomainHalfLifeYears('Databases')).toBe(10.0)
  })

  it('ranks candidate resources giving higher score to authorized channels and transcript availability', () => {
    const candidateA: RankingCandidate = {
      id: 'res-a',
      title: 'Random HTTP Video',
      viewCount: 1000,
      likeCount: 10,
      durationSeconds: 3600,
      hasTranscript: false,
      channelName: 'Random User',
    }

    const candidateB: RankingCandidate = {
      id: 'res-b',
      title: 'HTTP Methods Tutorial',
      viewCount: 200000,
      likeCount: 15000,
      durationSeconds: 1200,
      hasTranscript: true,
      channelName: 'FreeCodeCamp',
    }

    const scoreA = service.scoreCandidate(candidateA, 20)
    const scoreB = service.scoreCandidate(candidateB, 20)

    expect(scoreB.score).toBeGreaterThan(scoreA.score)
    expect(scoreB.reason).toContain('High authority channel')
    expect(scoreB.reason).toContain('Transcript available')
  })

  it('selects best candidate and persists score and readable reason', async () => {
    const candidates: RankingCandidate[] = [
      {
        id: 'res-1',
        title: 'Video 1',
        viewCount: 500,
        likeCount: 20,
        durationSeconds: 600,
        hasTranscript: false,
      },
      {
        id: 'res-2',
        title: 'Video 2',
        viewCount: 50000,
        likeCount: 3000,
        durationSeconds: 1200,
        hasTranscript: true,
        channelName: 'ByteByteGo',
      },
    ]

    const result = await service.rankAndSelectBest(candidates, 20)
    expect(result.best.id).toBe('res-2')
    expect(result.reason).toContain('High authority channel')
    expect(mockPrisma.resource.updateMany).toHaveBeenCalledWith({
      where: { id: 'res-2' },
      data: {
        rankScore: result.score,
        rankReason: result.reason,
      },
    })
  })
})
