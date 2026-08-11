import { Test, type TestingModule } from '@nestjs/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { QuizService } from './quiz.service'

describe('QuizService', () => {
  let service: QuizService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuizService,
        {
          provide: PrismaService,
          useValue: {
            resource: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'res-1',
                title: 'HTTP Methods Explained',
                description: 'Overview of GET and POST',
                transcripts: [{ fullText: 'GET is idempotent, POST is non-idempotent.' }],
              }),
            },
            quiz: {
              create: vi
                .fn()
                .mockResolvedValue({
                  id: 'qz-1',
                  title: 'Quiz: HTTP Methods Explained',
                  skillSlug: 'http',
                }),
              findUnique: vi.fn().mockResolvedValue({
                id: 'qz-1',
                questions: [
                  {
                    id: 'qq-1',
                    prompt: 'Which method is idempotent?',
                    options: ['GET', 'POST'],
                    correctOption: 0,
                    explanations: { 0: 'GET is idempotent', 1: 'POST is non-idempotent' },
                  },
                ],
              }),
            },
            quizQuestion: {
              create: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'qq-1', ...data }),
                ),
            },
            quizAttempt: {
              create: vi
                .fn()
                .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
                  Promise.resolve({ id: 'qa-1', ...data }),
                ),
            },
          },
        },
      ],
    }).compile()

    service = module.get<QuizService>(QuizService)
  })

  it('should generate transcript-grounded quiz for resource', async () => {
    const quiz = await service.generateQuiz('res-1', 'http')
    expect(quiz.quizId).toBe('qz-1')
    expect(quiz.questions.length).toBeGreaterThan(0)
    expect(quiz.questions[0]?.prompt).toContain('HTTP Methods Explained')
  })

  it('should grade quiz submission and return option explanations', async () => {
    const result = await service.submitQuizAttempt({
      userId: 'usr-1',
      quizId: 'qz-1',
      answers: [{ questionId: 'qq-1', selectedOption: 0 }],
    })

    expect(result.scorePct).toBe(100)
    expect(result.correctCount).toBe(1)
    expect(result.answerBreakdown[0]?.isCorrect).toBe(true)
    expect(result.answerBreakdown[0]?.explanation).toContain('GET is idempotent')
  })
})
