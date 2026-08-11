import { BadRequestException } from '@nestjs/common'
import { Test, type TestingModule } from '@nestjs/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { EmbeddingsService, type ChunkEmbedInput } from './embeddings.service'

describe('EmbeddingsService', () => {
  let service: EmbeddingsService
  let prisma: PrismaService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmbeddingsService,
        {
          provide: PrismaService,
          useValue: {
            chunk: {
              findMany: vi.fn().mockResolvedValue([]),
              create: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'chk-1', ...data }),
                ),
            },
          },
        },
      ],
    }).compile()

    service = module.get<EmbeddingsService>(EmbeddingsService)
    prisma = module.get<PrismaService>(PrismaService)
  })

  it('should generate 1536-dimensional mock vector', () => {
    const vector = service.generateVectorMock('HTTP caching headers')
    expect(vector.length).toBe(1536)
    expect(vector[0]).toBeGreaterThanOrEqual(0)
    expect(vector[0]).toBeLessThanOrEqual(1)
  })

  it('should throw BadRequestException if tokens exceed cost guard limit without admin override', async () => {
    const hugeChunks: ChunkEmbedInput[] = Array(500).fill({
      startSec: 0,
      endSec: 10,
      content: 'Large chunk content',
      contentHash: 'hash_huge',
      tokenCount: 500,
    }) as ChunkEmbedInput[] // 250,000 tokens

    await expect(service.processResourceEmbeddings('res-1', hugeChunks, false)).rejects.toThrow(
      BadRequestException,
    )
  })

  it('should process chunks and skip existing content hashes (idempotency)', async () => {
    vi.spyOn(prisma.chunk, 'findMany').mockResolvedValueOnce([
      {
        id: 'c-old',
        contentHash: 'hash_1',
        resourceId: 'res-1',
        startSec: 0,
        endSec: 10,
        content: 'Existing',
        tokenCount: 100,
        embeddingModel: 'model',
        embeddingVersion: 'v1',
        createdAt: new Date(),
      },
    ] as never)

    const chunks: ChunkEmbedInput[] = [
      { startSec: 0, endSec: 10, content: 'Existing', contentHash: 'hash_1', tokenCount: 100 },
      { startSec: 10, endSec: 20, content: 'New chunk', contentHash: 'hash_2', tokenCount: 100 },
    ]

    const result = await service.processResourceEmbeddings('res-1', chunks)
    expect(result.createdCount).toBe(1)
    expect(result.skippedCount).toBe(1)
  })
})
