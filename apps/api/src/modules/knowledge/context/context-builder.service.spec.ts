import { Test, type TestingModule } from '@nestjs/testing'
import { describe, expect, it, beforeEach, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { ContextBuilderService } from './context-builder.service'

describe('ContextBuilderService', () => {
  let service: ContextBuilderService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContextBuilderService,
        {
          provide: PrismaService,
          useValue: {
            learningMemory: {
              findMany: vi
                .fn()
                .mockResolvedValue([
                  {
                    id: 'm-1',
                    category: 'weakness',
                    content: 'Found recursion tricky last week',
                    confidence: 0.9,
                  },
                ]),
            },
          },
        },
      ],
    }).compile()

    service = module.get<ContextBuilderService>(ContextBuilderService)
  })

  it('should format seconds into M:SS correctly', () => {
    expect(service.formatSecToMin(272)).toEqual('4:32')
    expect(service.formatSecToMin(310)).toEqual('5:10')
  })

  it('should assemble numbered context blocks [1], [2] and include user memories', async () => {
    const searchResults = [
      {
        chunkId: 'chk-1',
        resourceId: 'res-1',
        startSec: 272,
        endSec: 310,
        content: 'GET requests should be idempotent.',
        score: 0.05,
        sourceTitle: 'HTTP Explained',
      },
    ]

    const context = await service.assembleContext('user-1', searchResults)
    expect(context.formattedBlocks).toContain('[1] From "HTTP Explained" (4:32–5:10)')
    expect(context.formattedBlocks).toContain('GET requests should be idempotent.')
    expect(context.userMemoriesText).toContain('Found recursion tricky last week')
    expect(context.citedChunks.length).toBe(1)
    const firstCited = context.citedChunks[0]
    expect(firstCited).toBeDefined()
    if (firstCited) {
      expect(firstCited.markerIndex).toBe(1)
    }
  })
})
