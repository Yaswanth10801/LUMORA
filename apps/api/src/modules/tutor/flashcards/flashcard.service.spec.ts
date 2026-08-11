import { Test, type TestingModule } from '@nestjs/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { FlashcardService } from './flashcard.service'

describe('FlashcardService', () => {
  let service: FlashcardService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FlashcardService,
        {
          provide: PrismaService,
          useValue: {
            resource: {
              findUnique: vi
                .fn()
                .mockResolvedValue({ id: 'res-1', title: 'HTTP Caching', description: 'Headers' }),
            },
            flashcard: {
              create: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'fc-1', ...data }),
                ),
              findMany: vi
                .fn()
                .mockResolvedValue([
                  {
                    id: 'fc-1',
                    userId: 'usr-1',
                    front: 'What is ETag?',
                    back: 'Validation header',
                  },
                ]),
              findUnique: vi.fn().mockResolvedValue({
                id: 'fc-1',
                userId: 'usr-1',
                interval: 1.0,
                easeFactor: 2.5,
                repetition: 1,
              }),
              update: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'fc-1', ...data }),
                ),
            },
            flashcardReview: {
              create: vi.fn().mockResolvedValue({ id: 'fcr-1' }),
            },
          },
        },
      ],
    }).compile()

    service = module.get<FlashcardService>(FlashcardService)
  })

  it('should return due flashcards for user', async () => {
    const due = await service.getDueQueue('usr-1')
    expect(due.length).toBe(1)
    expect(due[0]?.front).toBe('What is ETag?')
  })

  it('should update interval and easeFactor according to FSRS rating', async () => {
    const updated = await service.recordReview({
      userId: 'usr-1',
      flashcardId: 'fc-1',
      rating: 'GOOD',
    })

    expect(updated.interval).toBe(2.5) // 1.0 * 2.5 easeFactor
    expect(updated.repetition).toBe(2)
  })
})
