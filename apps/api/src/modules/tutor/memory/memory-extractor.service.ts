import { Injectable, Logger } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface ExtractedMemoryInput {
  userId: string
  category: 'preference' | 'strength' | 'weakness' | 'misconception' | 'background'
  content: string
  confidence?: number
}

export interface LearningMemoryData {
  id: string
  userId: string
  category: string
  content: string
  confidence: number
  createdAt: Date
  updatedAt: Date
}

interface DB {
  learningMemory: {
    findFirst(args: {
      where: { id?: string; userId?: string; category?: string; content?: string }
    }): Promise<LearningMemoryData | null>
    update(args: {
      where: { id: string }
      data: { confidence: number }
    }): Promise<LearningMemoryData>
    create(args: {
      data: { userId: string; category: string; content: string; confidence: number }
    }): Promise<LearningMemoryData>
    findMany(args: {
      where: { userId: string }
      orderBy: { updatedAt: 'desc' }
    }): Promise<LearningMemoryData[]>
    delete(args: { where: { id: string } }): Promise<{ id: string }>
  }
}

@Injectable()
export class MemoryExtractorService {
  private readonly logger = new Logger(MemoryExtractorService.name)

  constructor(private readonly prisma: PrismaService) {}

  private get db(): DB {
    return this.prisma as unknown as DB
  }

  /**
   * Extracts or updates a durable learning memory item for a user.
   */
  public async recordMemory(input: ExtractedMemoryInput) {
    const { userId, category, content, confidence = 0.5 } = input

    const existing = await this.db.learningMemory.findFirst({
      where: { userId, category, content },
    })

    if (existing) {
      const updatedConfidence = Math.min(1.0, existing.confidence + 0.2)
      return this.db.learningMemory.update({
        where: { id: existing.id },
        data: { confidence: updatedConfidence },
      })
    }

    return this.db.learningMemory.create({
      data: {
        userId,
        category,
        content,
        confidence,
      },
    })
  }

  /**
   * Retrieves all active learning memories for a user (used by Settings UI).
   */
  public async listUserMemories(userId: string) {
    return this.db.learningMemory.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    })
  }

  /**
   * Allows users to delete a memory (Acceptance #14 & Privacy Requirement).
   */
  public async deleteUserMemory(userId: string, memoryId: string) {
    const memory = await this.db.learningMemory.findFirst({
      where: { id: memoryId, userId },
    })

    if (!memory) return false

    await this.db.learningMemory.delete({
      where: { id: memoryId },
    })

    this.logger.log(`Deleted memory ${memoryId} for user ${userId}`)
    return true
  }
}
