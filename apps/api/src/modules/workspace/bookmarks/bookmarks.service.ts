import { Injectable, NotFoundException } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import type { PrismaClient } from '../../../generated/prisma'

export interface CreateBookmarkDto {
  userId: string
  targetType: 'RESOURCE' | 'NOTE' | 'TIMESTAMP' | 'CODE'
  targetId: string
  title: string
  collectionId?: string | undefined
  timestampSec?: number | undefined
}

export interface CreateCollectionDto {
  userId: string
  name: string
  description?: string | undefined
  isPublic?: boolean | undefined
}

@Injectable()
export class BookmarksService {
  constructor(private readonly prisma: PrismaService) {}

  private get client(): PrismaClient {
    return this.prisma as unknown as PrismaClient
  }

  async createBookmark(dto: CreateBookmarkDto) {
    if (dto.collectionId) {
      const collection = await this.client.collection.findFirst({
        where: { id: dto.collectionId, userId: dto.userId },
        select: { id: true },
      })
      if (!collection) {
        throw new NotFoundException('Collection not found')
      }
    }

    return this.client.bookmark.create({
      data: {
        userId: dto.userId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        title: dto.title,
        collectionId: dto.collectionId ?? null,
        timestampSec: dto.timestampSec ?? null,
      },
    })
  }

  async deleteBookmark(id: string, userId: string) {
    return this.client.bookmark.deleteMany({
      where: { id, userId },
    })
  }

  async listBookmarks(userId: string, collectionId?: string) {
    return this.client.bookmark.findMany({
      where: {
        userId,
        ...(collectionId ? { collectionId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createCollection(dto: CreateCollectionDto) {
    return this.client.collection.create({
      data: {
        userId: dto.userId,
        name: dto.name,
        description: dto.description ?? null,
        isPublic: dto.isPublic ?? false,
      },
    })
  }

  async listCollections(userId: string) {
    return this.client.collection.findMany({
      where: { userId },
      include: {
        bookmarks: {
          where: { userId },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    })
  }
}
