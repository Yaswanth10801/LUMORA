import { Inject, Injectable, Logger } from '@nestjs/common'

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

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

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

  /**
   * Identifies durable learner signals (misconceptions, weaknesses, strengths, preferences)
   * from conversational interaction and records them if present.
   */
  public async extractAndRecordSignals(
    userId: string,
    userQuery: string,
    _tutorReply?: string,
  ): Promise<LearningMemoryData[]> {
    if (!userId || !userQuery || userQuery.trim().length === 0) {
      return []
    }

    const trimmed = userQuery.trim()
    const recorded: LearningMemoryData[] = []

    // 1. Check for Misconceptions
    const misconceptionMatch =
      /i (?:think|thought|believe)\s+(?:that\s+)?(every\s+[^?,.!]+?\s+(?:must|needs? to|always)\s+[^?,.!]+)/i.exec(
        trimmed,
      ) ??
      /i (?:think|thought|believe)\s+(?:that\s+)?([^?,.!]+?\s+always\s+(?:requires?|needs?|must use|has|have)\s+[^?,.!]+)/i.exec(
        trimmed,
      ) ??
      /doesn't\s+([^?,.!]+?\s+always\s+(?:require|need|must|have)\s+[^?,.!]+)/i.exec(trimmed) ??
      /isn't\s+(?:it true that\s+)?([^?,.!]+?\s+always\s+[^?,.!]+)/i.exec(trimmed)

    if (misconceptionMatch?.[1]) {
      const cleanContent = misconceptionMatch[1].trim()
      if (cleanContent.length > 5) {
        const mem = await this.recordMemory({
          userId,
          category: 'misconception',
          content: cleanContent,
          confidence: 0.9,
        })
        recorded.push(mem)
      }
    }

    // 2. Check for Weaknesses
    const weaknessMatch =
      /i (?:don't|do not)\s+understand\s+([^?,.!]+)/i.exec(trimmed) ??
      /i (?:struggle|have trouble|am struggling)\s+with\s+([^?,.!]+)/i.exec(trimmed) ??
      /i(?:'m| am)\s+confused\s+(?:about|by)\s+([^?,.!]+)/i.exec(trimmed)

    if (weaknessMatch?.[1]) {
      const cleanContent = weaknessMatch[1].trim()
      if (cleanContent.length > 3) {
        const mem = await this.recordMemory({
          userId,
          category: 'weakness',
          content: cleanContent,
          confidence: 0.85,
        })
        recorded.push(mem)
      }
    }

    // 3. Check for Strengths / Prior Understanding
    const strengthMatch =
      /i already\s+(?:understand|know|mastered)\s+([^?,.!]+)/i.exec(trimmed) ??
      /i(?:'m| am)\s+(?:confident|comfortable)\s+with\s+([^?,.!]+)/i.exec(trimmed) ??
      /i have (?:a )?strong\s+([^?,.!]+)\s+(?:ability|skill|foundation)/i.exec(trimmed)

    if (strengthMatch?.[1]) {
      const cleanContent = strengthMatch[1].trim()
      if (cleanContent.length > 3) {
        const mem = await this.recordMemory({
          userId,
          category: 'strength',
          content: cleanContent,
          confidence: 0.85,
        })
        recorded.push(mem)
      }
    }

    // 4. Check for Preferences
    const prefMatch = /i (?:prefer|learn best with|learn best by)\s+([^?,.!]+)/i.exec(trimmed)

    if (prefMatch?.[1]) {
      const cleanContent = prefMatch[1].trim()
      if (cleanContent.length > 3) {
        const mem = await this.recordMemory({
          userId,
          category: 'preference',
          content: cleanContent,
          confidence: 0.8,
        })
        recorded.push(mem)
      }
    }

    return recorded
  }
}
