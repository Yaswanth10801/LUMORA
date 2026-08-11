import { Injectable, NotFoundException } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface ExerciseHintResponse {
  exerciseId: string
  hintLevel: number
  hintContent: string
  isFullSolution: boolean
}

interface DB {
  practiceExercise: {
    findUnique(args: {
      where: { id: string }
    }): Promise<{ id: string; title: string; task: string; hints?: unknown } | null>
  }
  exerciseAttempt: {
    findFirst(args: {
      where: { userId: string; exerciseId: string }
    }): Promise<{ id: string; hintLevel: number } | null>
    update(args: {
      where: { id: string }
      data: { hintLevel: number }
    }): Promise<{ id: string; hintLevel: number }>
    create(args: {
      data: { userId: string; exerciseId: string; hintLevel?: number; isSolved?: boolean }
    }): Promise<{ id: string; hintLevel: number }>
  }
}

@Injectable()
export class ExerciseService {
  constructor(private readonly prisma: PrismaService) {}

  private get db(): DB {
    return this.prisma as unknown as DB
  }

  public async getExercise(exerciseId: string) {
    const exercise = await this.db.practiceExercise.findUnique({
      where: { id: exerciseId },
    })
    if (!exercise) throw new NotFoundException(`Exercise ${exerciseId} not found`)
    return exercise
  }

  /**
   * Returns hints in strict 4-level graduated order. Never jumps straight to Level 4 (Full Solution).
   */
  public async getGraduatedHint(userId: string, exerciseId: string): Promise<ExerciseHintResponse> {
    const exercise = await this.getExercise(exerciseId)

    // Find existing attempt
    let attempt = await this.db.exerciseAttempt.findFirst({
      where: { userId, exerciseId },
    })

    let currentLevel = attempt ? attempt.hintLevel + 1 : 1
    if (currentLevel > 4) currentLevel = 4

    const hintsList = (exercise.hints as string[] | undefined) ?? [
      'Level 1: Look at how HTTP methods handle parameters.',
      'Level 2: Idempotent requests produce identical state regardless of repetition count.',
      'Level 3: Structure your fetch call with method: "GET".',
      'Level 4: Solution: fetch("/api/v1/resource", { method: "GET" })',
    ]

    const hintContent = hintsList[currentLevel - 1] ?? 'Hint unavailable.'

    if (attempt) {
      attempt = await this.db.exerciseAttempt.update({
        where: { id: attempt.id },
        data: { hintLevel: currentLevel },
      })
    } else {
      attempt = await this.db.exerciseAttempt.create({
        data: {
          userId,
          exerciseId,
          hintLevel: currentLevel,
        },
      })
    }

    return {
      exerciseId,
      hintLevel: currentLevel,
      hintContent,
      isFullSolution: currentLevel === 4,
    }
  }

  public async submitSolution(userId: string, exerciseId: string, solutionCode: string) {
    await this.getExercise(exerciseId)

    const isSolved = solutionCode.trim().length > 0 && !solutionCode.includes('TODO')

    await this.db.exerciseAttempt.create({
      data: {
        userId,
        exerciseId,
        isSolved,
      },
    })

    return {
      exerciseId,
      isSolved,
      feedback: isSolved
        ? 'Exercise solved successfully!'
        : 'Code incomplete. Request a hint if you need guidance.',
    }
  }
}
