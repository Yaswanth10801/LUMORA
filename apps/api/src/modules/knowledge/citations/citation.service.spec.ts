import { Test, type TestingModule } from '@nestjs/testing'
import { describe, expect, it, beforeEach, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { CitationService } from './citation.service'

describe('CitationService', () => {
  let service: CitationService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitationService,
        {
          provide: PrismaService,
          useValue: {
            citation: {
              create: vi
                .fn()
                .mockImplementation(({ data }: any) => Promise.resolve({ id: 'cit-1', ...data })),
            },
          },
        },
      ],
    }).compile()

    service = module.get<CitationService>(CitationService)
  })

  it('should parse valid citations [1] and [2] correctly', () => {
    const aiText = 'GET is idempotent [1]. PUT replaces resources [2].'
    const blocks = [
      { markerIndex: 1, chunkId: 'c-1', startSec: 0, endSec: 10, sourceTitle: 'HTTP GET' },
      { markerIndex: 2, chunkId: 'c-2', startSec: 10, endSec: 20, sourceTitle: 'HTTP PUT' },
    ]

    const result = service.parseAndValidateCitations(aiText, blocks)
    expect(result.validCitations.length).toBe(2)
    expect(result.strippedMarkers.length).toBe(0)
    expect(result.cleanedText).toContain('[1]')
  })

  it('should strip hallucinated citations like [4] when only 1 block was provided', () => {
    const aiText = 'GET is idempotent [1]. This is fake info [4].'
    const blocks = [
      { markerIndex: 1, chunkId: 'c-1', startSec: 0, endSec: 10, sourceTitle: 'HTTP GET' },
    ]

    const result = service.parseAndValidateCitations(aiText, blocks)
    expect(result.validCitations.length).toBe(1)
    expect(result.strippedMarkers).toEqual([4])
    expect(result.cleanedText).toEqual('GET is idempotent [1]. This is fake info .')
  })
})
