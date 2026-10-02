import { Injectable } from '@nestjs/common'
import { NotFoundError, ValidationError } from '../../common/errors/app-error'
import { ResourceType } from '../../generated/prisma/enums'
const LearningItemType = {
  VIDEO: 'VIDEO',
  ARTICLE: 'ARTICLE',
  EXERCISE: 'EXERCISE',
} as const
import { PrismaService } from '../../infra/prisma/prisma.service'

import { ContentFetcherService } from './fetcher/content-fetcher.service'
import { ResourceRankingService } from './ranking/resource-ranking.service'
import { TranscriptService } from './transcript/transcript.service'
import { YouTubeService } from './youtube/youtube.service'

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly youtube: YouTubeService,
    private readonly transcript: TranscriptService,
    private readonly ranking: ResourceRankingService,
    private readonly fetcher: ContentFetcherService,
  ) {}

  async populateRoadmap(userId: string, roadmapId: string) {
    const roadmap = await this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
      include: {
        modules: {
          include: {
            items: {
              include: { resource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    })

    if (roadmap?.userId !== userId) {
      throw new NotFoundError('roadmap')
    }

    const populatedItems = []

    for (const mod of roadmap.modules) {
      for (const item of mod.items) {
        if (item.resourceId) {
          populatedItems.push(item)
          continue
        }

        const searchQuery = item.skillSlug ?? item.title

        // Search YouTube for video or fetch docs for article
        if (item.type === LearningItemType.VIDEO) {
          const ytResults = await this.youtube.searchVideos(searchQuery, {
            estimatedMinutes: item.estMinutes,
            maxResults: 5,
          })

          if (ytResults.length > 0) {
            const candidates = ytResults.map((v) => ({
              id: v.id,
              title: v.title,
              description: v.description,
              channelName: v.channelName,
              viewCount: v.viewCount,
              likeCount: v.likeCount,
              durationSeconds: v.durationSeconds,
              publishedAt: v.publishedAt,
              hasTranscript: true,
              domain: roadmap.domain ?? 'General',
            }))

            // Rank candidates
            const { best } = await this.ranking.rankAndSelectBest(candidates, item.estMinutes)

            const dbResource = await this.prisma.resource.findUnique({
              where: { type_externalId: { type: ResourceType.YOUTUBE_VIDEO, externalId: best.id } },
            })

            if (dbResource) {
              await this.prisma.learningItem.update({
                where: { id: item.id },
                data: { resourceId: dbResource.id },
              })

              // Queue transcript extraction
              await this.transcript.fetchOrExtractTranscript(dbResource.id)
            }
          }
        } else {
          // Article or Docs item
          const docsResource = await this.fetcher.fetchArticleOrDocs(
            `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(searchQuery)}`,
            item.title,
          )

          await this.prisma.learningItem.update({
            where: { id: item.id },
            data: { resourceId: docsResource.id },
          })
        }
      }
    }

    return this.prisma.roadmap.findUnique({
      where: { id: roadmapId },
      include: {
        modules: {
          include: {
            items: {
              include: { resource: true },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
      },
    })
  }

  async getItemAlternatives(userId: string, _roadmapId: string, itemId: string) {
    const item = await this.prisma.learningItem.findUnique({
      where: { id: itemId },
      include: { module: { include: { roadmap: true } }, resource: true },
    })

    if (!item || item.module.roadmap.userId !== userId) {
      throw new NotFoundError('learning item')
    }

    const searchQuery = item.skillSlug ?? item.title
    const ytResults = await this.youtube.searchVideos(searchQuery, { maxResults: 5 })

    return ytResults.map((v, idx) => ({
      id: v.id,
      title: v.title,
      channelName: v.channelName,
      durationMinutes: Math.round(v.durationSeconds / 60),
      reason: idx === 0 ? 'Top ranked match' : 'Alternative tutorial with clear explanations',
      isCurrent: item.resource?.externalId === v.id,
    }))
  }

  async selectAlternative(
    userId: string,
    _roadmapId: string,
    itemId: string,
    selectedResourceId: string,
  ) {
    const item = await this.prisma.learningItem.findUnique({
      where: { id: itemId },
      include: { module: { include: { roadmap: true } } },
    })

    if (!item || item.module.roadmap.userId !== userId) {
      throw new NotFoundError('learning item')
    }

    const resource =
      (await this.prisma.resource.findUnique({ where: { id: selectedResourceId } })) ??
      (await this.prisma.resource.findFirst({ where: { externalId: selectedResourceId } }))

    if (!resource) {
      throw new ValidationError({
        resource: `Selected resource '${selectedResourceId}' not found.`,
      })
    }

    const previousResourceId = item.resourceId

    await this.prisma.learningItem.update({
      where: { id: item.id },
      data: { resourceId: resource.id },
    })

    await this.prisma.resourceSelectionLog.create({
      data: {
        userId,
        learningItemId: item.id,
        selectedResourceId: resource.id,
        previousResourceId,
      },
    })

    return resource
  }

  async searchYouTubeVideos(
    query: string,
    options?: { maxResults?: number; estimatedMinutes?: number; forceLive?: boolean },
  ) {
    if (!query || query.trim().length === 0) return []
    return this.youtube.searchVideos(query, options)
  }
}
