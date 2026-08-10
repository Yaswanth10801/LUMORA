import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type PrismaService } from '../../../infra/prisma/prisma.service'
import { type RedisService } from '../../../infra/redis/redis.service'

import { YouTubeService } from './youtube.service'

describe('YouTubeService', () => {
  let service: YouTubeService
  let mockPrisma: {
    resource: {
      upsert: ReturnType<typeof vi.fn>
    }
  }
  let mockRedis: {
    get: ReturnType<typeof vi.fn>
    set: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    mockPrisma = {
      resource: {
        upsert: vi.fn().mockImplementation(() => Promise.resolve({})),
      },
    }

    mockRedis = {
      get: vi.fn().mockImplementation(() => Promise.resolve(null)),
      set: vi.fn().mockImplementation(() => Promise.resolve('OK')),
    }

    service = new YouTubeService(
      mockPrisma as unknown as PrismaService,
      mockRedis as unknown as RedisService,
    )
  })

  it('searches YouTube videos, caches search in Redis for 7 days, and saves to DB', async () => {
    const results = await service.searchVideos('HTTP methods', { maxResults: 5 })
    expect(results).toHaveLength(5)
    expect(mockRedis.get).toHaveBeenCalledOnce()
    expect(mockRedis.set).toHaveBeenCalledOnce()
    expect(mockPrisma.resource.upsert).toHaveBeenCalledTimes(5)
  })

  it('returns cached search results from Redis without consuming quota', async () => {
    const fakeCached = [
      {
        id: 'cached-1',
        title: 'Cached Video',
        description: 'Desc',
        url: 'https://youtube.com/watch?v=cached-1',
        thumbnailUrl: 'https://img.com/1.jpg',
        channelName: 'Channel',
        viewCount: 1000,
        likeCount: 50,
        durationSeconds: 600,
        publishedAt: new Date().toISOString(),
        embeddable: true,
      },
    ]
    mockRedis.get.mockImplementationOnce(() => Promise.resolve(JSON.stringify(fakeCached)))

    const results = await service.searchVideos('HTTP methods')
    expect(results).toHaveLength(1)
    expect(results[0]?.title).toBe('Cached Video')
    expect(mockPrisma.resource.upsert).not.toHaveBeenCalled()
  })

  it('monitors daily quota and switches to cache mode at 80% threshold', async () => {
    const initialStatus = service.getQuotaStatus()
    expect(initialStatus.isExceeded).toBe(false)

    // Simulate quota consumption up to 8000 units
    for (let i = 0; i < 80; i++) {
      await service.searchVideos(`query_${String(i)}`)
    }

    const updatedStatus = service.getQuotaStatus()
    expect(updatedStatus.isExceeded).toBe(true)

    // Next search when quota is exceeded returns empty array (cache mode)
    const empty = await service.searchVideos('new query')
    expect(empty).toEqual([])
  })
})
