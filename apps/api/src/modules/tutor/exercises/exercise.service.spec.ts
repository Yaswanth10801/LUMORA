import { Test, type TestingModule } from '@nestjs/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { ExerciseService } from './exercise.service'

describe('ExerciseService', () => {
  let service: ExerciseService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExerciseService,
        {
          provide: PrismaService,
          useValue: {
            practiceExercise: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'ex-1',
                title: 'Implement GET Request',
                task: 'Write a GET request',
                hints: [
                  'Level 1: Nudge area',
                  'Level 2: Concept hint',
                  'Level 3: Structure hint',
                  'Level 4: Full solution',
                ],
              }),
            },
            exerciseAttempt: {
              findFirst: vi.fn().mockResolvedValue(null),
              create: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'ea-1', hintLevel: 1, ...data }),
                ),
              update: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'ea-1', ...data }),
                ),
            },
          },
        },
      ],
    }).compile()

    service = module.get<ExerciseService>(ExerciseService)
  })

  it('should return graduated hint level 1 on first request and not jump to full solution', async () => {
    const hint = await service.getGraduatedHint('usr-1', 'ex-1')
    expect(hint.hintLevel).toBe(1)
    expect(hint.isFullSolution).toBe(false)
    expect(hint.hintContent).toBe('Level 1: Nudge area')
  })
})
