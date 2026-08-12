import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import type { PrismaClient } from '../../../generated/prisma'

export interface CreateHighlightDto {
  userId: string
  resourceId: string
  itemId?: string | undefined
  text: string
  color?: string | undefined
  comment?: string | undefined
  startSec?: number | undefined
  endSec?: number | undefined
}

@Injectable()
export class HighlightsService {
  constructor(private readonly prisma: PrismaService) {}

  private get client(): PrismaClient {
    return this.prisma as unknown as PrismaClient
  }

  async createHighlight(dto: CreateHighlightDto) {
    return this.client.highlight.create({
      data: {
        userId: dto.userId,
        resourceId: dto.resourceId,
        itemId: dto.itemId ?? null,
        text: dto.text,
        color: dto.color ?? 'YELLOW',
        comment: dto.comment ?? null,
        startSec: dto.startSec ?? null,
        endSec: dto.endSec ?? null,
      },
    })
  }

  async deleteHighlight(id: string, userId: string) {
    return this.client.highlight.deleteMany({
      where: { id, userId },
    })
  }

  async listHighlights(userId: string, resourceId?: string) {
    return this.client.highlight.findMany({
      where: {
        userId,
        ...(resourceId ? { resourceId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    })
  }
}
