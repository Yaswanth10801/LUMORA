import { Test, type TestingModule } from '@nestjs/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'
import { EmbeddingsService } from '../embeddings/embeddings.service'

import { HybridSearchService } from './hybrid-search.service'

describe('HybridSearchService', () => {
  let service: HybridSearchService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HybridSearchService,
        EmbeddingsService,
        {
          provide: PrismaService,
          useValue: {
            chunk: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'chk-1',
                  resourceId: 'res-1',
                  startSec: 0,
                  endSec: 30,
                  content:
                    'From "HTTP Methods"\nHTTP GET is used for reading data and is idempotent.',
                  resource: { title: 'HTTP Methods' },
                },
                {
                  id: 'chk-2',
                  resourceId: 'res-1',
                  startSec: 30,
                  endSec: 60,
                  content: 'From "HTTP Methods"\nHTTP POST is used for creating new resources.',
                  resource: { title: 'HTTP Methods' },
                },
              ]),
            },
          },
        },
      ],
    }).compile()

    service = module.get<HybridSearchService>(HybridSearchService)
  })

  it('should calculate RRF scores combining vector and keyword rankings', () => {
    const vectorRank = [
      { id: 'chk-1', rank: 1 },
      { id: 'chk-2', rank: 2 },
    ]
    const keywordRank = [{ id: 'chk-1', rank: 1 }]

    const rrf = service.calculateRrfScores(vectorRank, keywordRank)
    expect(rrf.get('chk-1')).toBeGreaterThan(rrf.get('chk-2') ?? 0)
  })

  it('should return relevant hybrid search results', async () => {
    const results = await service.search('HTTP GET idempotent', { resourceId: 'res-1' })
    expect(results.length).toBeGreaterThan(0)
    const foundIdempotent = results.some((r) => r.content.includes('idempotent'))
    expect(foundIdempotent).toBe(true)
    expect(results[0]?.sourceTitle).toEqual('HTTP Methods')
  })

  it('should return empty array when query is empty or no matches exist', async () => {
    const emptyResults = await service.search('')
    expect(emptyResults).toEqual([])
  })
})
