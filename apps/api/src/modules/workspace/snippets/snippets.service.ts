import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import type { PrismaClient } from '../../../generated/prisma'

export interface CreateSnippetDto {
  userId: string
  title: string
  language: string
  code: string
  itemId?: string | undefined
}

@Injectable()
export class SnippetsService {
  constructor(private readonly prisma: PrismaService) {}

  private get client(): PrismaClient {
    return this.prisma as unknown as PrismaClient
  }

  async createSnippet(dto: CreateSnippetDto) {
    return this.client.snippet.create({
      data: {
        userId: dto.userId,
        title: dto.title,
        language: dto.language,
        code: dto.code,
        itemId: dto.itemId ?? null,
      },
    })
  }

  async listSnippets(userId: string) {
    return this.client.snippet.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    })
  }

  async deleteSnippet(id: string, userId: string) {
    return this.client.snippet.deleteMany({
      where: { id, userId },
    })
  }
}
