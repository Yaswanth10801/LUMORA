import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import type { PrismaClient } from '../../../generated/prisma'

export interface CreateNoteDto {
  userId: string
  title: string
  content: string
  resourceId?: string | undefined
  itemId?: string | undefined
  tags?: string[] | undefined
  folder?: string | undefined
  startSec?: number | undefined
  endSec?: number | undefined
}

export interface UpdateNoteDto {
  title?: string | undefined
  content?: string | undefined
  tags?: string[] | undefined
  folder?: string | undefined
}

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  private get client(): PrismaClient {
    return this.prisma as unknown as PrismaClient
  }

  async createNote(dto: CreateNoteDto) {
    return this.client.note.create({
      data: {
        userId: dto.userId,
        title: dto.title,
        content: dto.content,
        resourceId: dto.resourceId ?? null,
        itemId: dto.itemId ?? null,
        tags: dto.tags ?? [],
        folder: dto.folder ?? 'General',
        startSec: dto.startSec ?? null,
        endSec: dto.endSec ?? null,
      },
    })
  }

  async updateNote(id: string, userId: string, dto: UpdateNoteDto) {
    return this.client.note.updateMany({
      where: { id, userId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
        ...(dto.folder !== undefined ? { folder: dto.folder } : {}),
      },
    })
  }

  async deleteNote(id: string, userId: string) {
    return this.client.note.deleteMany({
      where: { id, userId },
    })
  }

  async getNoteById(id: string, userId: string) {
    return this.client.note.findFirst({
      where: { id, userId },
    })
  }

  async listNotes(userId: string, folder?: string, query?: string) {
    return this.client.note.findMany({
      where: {
        userId,
        ...(folder ? { folder } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { content: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
    })
  }

  generateAiAction(action: 'summarize' | 'cleanup' | 'flashcards', rawContent: string) {
    if (action === 'summarize') {
      return {
        action: 'summarize',
        output: `### AI Summary\n- Key Concept: Core learning objectives extracted from notes.\n- Takeaway: Main points summarized cleanly.\n\n${rawContent}`,
      }
    }

    if (action === 'cleanup') {
      return {
        action: 'cleanup',
        output: `## Structured Study Notes\n\n### Overview\n${rawContent}`,
      }
    }

    return {
      action: 'flashcards',
      output: JSON.stringify([
        { front: 'What is the primary topic of this note?', back: rawContent.slice(0, 50) },
      ]),
    }
  }
}
