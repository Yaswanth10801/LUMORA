import { Test, type TestingModule } from '@nestjs/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { MemoryExtractorService } from './memory-extractor.service'

describe('MemoryExtractorService', () => {
  let service: MemoryExtractorService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MemoryExtractorService,
        {
          provide: PrismaService,
          useValue: {
            learningMemory: {
              findFirst: vi.fn().mockResolvedValue(null),
              create: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'mem-1', ...data }),
                ),
              findMany: vi
                .fn()
                .mockResolvedValue([
                  {
                    id: 'mem-1',
                    userId: 'usr-1',
                    category: 'weakness',
                    content: 'Confuses recursion',
                    confidence: 0.8,
                  },
                ]),
              delete: vi.fn().mockResolvedValue({ id: 'mem-1' }),
            },
          },
        },
      ],
    }).compile()

    service = module.get<MemoryExtractorService>(MemoryExtractorService)
  })

  it('should record a new learning memory for user', async () => {
    const mem = await service.recordMemory({
      userId: 'usr-1',
      category: 'weakness',
      content: 'Confuses recursion',
    })
    expect(mem.id).toBe('mem-1')
  })

  it('should list user memories for Settings UI', async () => {
    const memories = await service.listUserMemories('usr-1')
    expect(memories.length).toBe(1)
    expect(memories[0]?.category).toBe('weakness')
  })
})
