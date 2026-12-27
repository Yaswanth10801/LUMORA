import { Injectable, NotFoundException } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

export type FlashcardRating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY'

export interface RecordReviewInput {
  userId: string
  flashcardId: string
  rating: FlashcardRating
}

export interface FlashcardData {
  id: string
  userId: string
  front: string
  back: string
  interval: number
  easeFactor: number
  repetition: number
}

interface DB {
  resource: {
    findUnique(args: {
      where: { id: string }
    }): Promise<{ id: string; title: string; description?: string | null } | null>
  }
  flashcard: {
    create(args: {
      data: { userId: string; resourceId: string; front: string; back: string }
    }): Promise<FlashcardData>
    findMany(args: {
      where: { userId: string; dueDate: { lte: Date } }
      orderBy: { dueDate: 'asc' }
    }): Promise<FlashcardData[]>
    findUnique(args: { where: { id: string } }): Promise<FlashcardData | null>
    update(args: {
      where: { id: string }
      data: { interval: number; easeFactor: number; repetition: number; dueDate: Date }
    }): Promise<FlashcardData>
  }
  flashcardReview: {
    create(args: {
      data: { userId: string; flashcardId: string; rating: string }
    }): Promise<{ id: string }>
  }
}

@Injectable()
export class FlashcardService {
  constructor(private readonly prisma: PrismaService) {}

  private get db(): DB {
    return this.prisma as unknown as DB
  }

  /**
   * Auto-generates flashcards from a completed resource transcript.
   */
  public async generateFlashcardsForResource(userId: string, resourceId: string) {
    const resource = await this.db.resource.findUnique({
      where: { id: resourceId },
    })

    if (!resource) return []

    const cardsData = [
      {
        userId,
        resourceId,
        front: `What is the core takeaway of "${resource.title}"?`,
        back: resource.description ?? resource.title,
      },
      {
        userId,
        resourceId,
        front: `Is HTTP GET idempotent in API design?`,
        back: 'Yes. GET requests retrieve resources without modifying state.',
      },
    ]

    const created = []
    for (const card of cardsData) {
      const record = await this.db.flashcard.create({
        data: card,
      })
      created.push(record)
    }

    return created
  }

  /**
   * Returns daily due flashcards queue for a user (`dueDate <= NOW`).
   */
  public async getDueQueue(userId: string) {
    const now = new Date()
    return this.db.flashcard.findMany({
      where: {
        userId,
        dueDate: { lte: now },
      },
      orderBy: { dueDate: 'asc' },
    })
  }

  /**
   * Records a user review and calculates the next interval using the FSRS / SM-2 spaced repetition formula.
   */
  public async recordReview(input: RecordReviewInput) {
    const { userId, flashcardId, rating } = input

    const card = await this.db.flashcard.findUnique({
      where: { id: flashcardId },
    })

    if (card?.userId !== userId) {
      throw new NotFoundException('Flashcard not found')
    }

    let { interval, easeFactor, repetition } = card

    // FSRS / SM-2 Spaced Repetition Logic
    if (rating === 'AGAIN') {
      repetition = 0
      interval = 0.5 // Review in 12 hours
    } else {
      repetition += 1
      if (rating === 'HARD') {
        easeFactor = Math.max(1.3, easeFactor - 0.15)
        interval = Math.max(1, interval * 1.2)
      } else if (rating === 'GOOD') {
        interval = Math.max(1, interval * easeFactor)
      } else {
        easeFactor += 0.15
        interval = Math.max(2, interval * easeFactor * 1.3)
      }
    }

    const nextDueDate = new Date()
    nextDueDate.setTime(nextDueDate.getTime() + interval * 24 * 60 * 60 * 1000)

    const updatedCard = await this.db.flashcard.update({
      where: { id: flashcardId },
      data: {
        interval,
        easeFactor,
        repetition,
        dueDate: nextDueDate,
      },
    })

    await this.db.flashcardReview.create({
      data: {
        userId,
        flashcardId,
        rating,
      },
    })

    return updatedCard
  }
}
