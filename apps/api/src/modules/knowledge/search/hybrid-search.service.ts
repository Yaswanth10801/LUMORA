import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'
import { EmbeddingsService } from '../embeddings/embeddings.service'

import type { Prisma } from '../../../generated/prisma/client'

export interface SearchScope {
  resourceId?: string
  learningItemId?: string
  roadmapId?: string
}

export interface HybridSearchResult {
  chunkId: string
  resourceId: string
  startSec: number
  endSec: number
  content: string
  score: number
  sourceTitle?: string
}

@Injectable()
export class HybridSearchService {
  private readonly RELEVANCE_FLOOR = 0.012 // Minimum combined RRF score required

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingsService: EmbeddingsService,
  ) {}

  /**
   * Reciprocal Rank Fusion (RRF) merging algorithm.
   */
  public calculateRrfScores(
    vectorResults: { id: string; rank: number }[],
    keywordResults: { id: string; rank: number }[],
    k = 60,
  ): Map<string, number> {
    const scores = new Map<string, number>()

    for (const item of vectorResults) {
      const current = scores.get(item.id) ?? 0
      scores.set(item.id, current + 1 / (k + item.rank))
    }

    for (const item of keywordResults) {
      const current = scores.get(item.id) ?? 0
      scores.set(item.id, current + 1 / (k + item.rank))
    }

    return scores
  }

  /**
   * Performs hybrid search combining semantic vector rank and full-text keyword rank.
   */
  public async search(
    query: string,
    scope?: SearchScope,
    limit = 5,
  ): Promise<HybridSearchResult[]> {
    if (!query || query.trim().length === 0) return []

    const queryTerms = query.toLowerCase().split(/\s+/).filter(Boolean)
    const queryVector = this.embeddingsService.generateVectorMock(query)

    // Fetch candidate chunks from Prisma DB
    const isUuid = (val?: string): boolean =>
      typeof val === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val)

    const whereClause: Prisma.ChunkWhereInput = {}
    if (scope?.resourceId && isUuid(scope.resourceId)) {
      whereClause.resourceId = scope.resourceId
    }

    const chunks = await this.prisma.chunk.findMany({
      where: whereClause,
      include: {
        resource: {
          select: { title: true },
        },
      },
      take: 200,
    })

    if (chunks.length === 0) return []

    // 1. Vector similarity rank
    const scoredByVector = chunks
      .map((c) => {
        const cVector = this.embeddingsService.generateVectorMock(c.content)
        let dotProduct = 0
        for (let i = 0; i < queryVector.length && i < cVector.length; i++) {
          const qVal = queryVector[i] ?? 0
          const cVal = cVector[i] ?? 0
          dotProduct += qVal * cVal
        }
        return { chunk: c, similarity: dotProduct }
      })
      .sort((a, b) => b.similarity - a.similarity)

    const vectorRankList = scoredByVector.slice(0, 20).map((item, idx) => ({
      id: item.chunk.id,
      rank: idx + 1,
    }))

    // 2. Keyword full-text rank
    const scoredByKeyword = chunks
      .map((c) => {
        const lowerContent = c.content.toLowerCase()
        let matches = 0
        for (const term of queryTerms) {
          if (lowerContent.includes(term)) matches++
        }
        return { chunk: c, matches }
      })
      .filter((item) => item.matches > 0)
      .sort((a, b) => b.matches - a.matches)

    const keywordRankList = scoredByKeyword.slice(0, 20).map((item, idx) => ({
      id: item.chunk.id,
      rank: idx + 1,
    }))

    // 3. Reciprocal Rank Fusion Merge
    const rrfMap = this.calculateRrfScores(vectorRankList, keywordRankList)
    const chunkMap = new Map(chunks.map((c) => [c.id, c]))

    const mergedResults: HybridSearchResult[] = []
    for (const [chunkId, score] of rrfMap.entries()) {
      if (score >= this.RELEVANCE_FLOOR) {
        const chunk = chunkMap.get(chunkId)
        if (chunk) {
          mergedResults.push({
            chunkId: chunk.id,
            resourceId: chunk.resourceId,
            startSec: chunk.startSec,
            endSec: chunk.endSec,
            content: chunk.content,
            score,
            sourceTitle: chunk.resource.title,
          })
        }
      }
    }

    // Sort by combined RRF score descending
    mergedResults.sort((a, b) => b.score - a.score)

    return mergedResults.slice(0, limit)
  }
}
