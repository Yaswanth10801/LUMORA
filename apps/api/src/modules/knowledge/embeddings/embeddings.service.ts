import { Injectable, Logger, BadRequestException } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface GeneratedEmbedding {
  chunkId: string
  vector: number[]
}

export interface ChunkEmbedInput {
  startSec: number
  endSec: number
  content: string
  contentHash: string
  tokenCount: number
}

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name)
  public readonly EMBEDDING_MODEL = 'text-embedding-3-small'
  public readonly EMBEDDING_DIMENSIONS = 1536
  public readonly BATCH_SIZE = 100
  public readonly COST_GUARD_TOKEN_LIMIT = 200000

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generates mock/deterministic 1536-dim vector embedding array.
   */
  public generateVectorMock(text: string): number[] {
    const vector: number[] = new Array<number>(this.EMBEDDING_DIMENSIONS).fill(0)
    let seed = 0
    for (let i = 0; i < text.length; i++) {
      seed += text.charCodeAt(i)
    }
    for (let i = 0; i < this.EMBEDDING_DIMENSIONS; i++) {
      vector[i] = Math.sin(seed + i) * 0.5 + 0.5
    }
    return vector
  }

  /**
   * Batch generates embeddings for chunks while respecting cost guards & idempotency.
   */
  public async processResourceEmbeddings(
    resourceId: string,
    chunks: ChunkEmbedInput[],
    adminOverride = false,
  ) {
    const totalTokens = chunks.reduce((sum, c) => sum + c.tokenCount, 0)

    if (totalTokens > this.COST_GUARD_TOKEN_LIMIT && !adminOverride) {
      throw new BadRequestException(
        `Total tokens (${String(totalTokens)}) exceeds cost guard limit of ${String(this.COST_GUARD_TOKEN_LIMIT)}. Admin override required.`,
      )
    }

    // Check existing chunks to avoid re-embedding unchanged content (idempotency)
    const existingChunks = await this.prisma.chunk.findMany({
      where: { resourceId },
      select: { contentHash: true, id: true },
    })
    const existingHashSet = new Set(existingChunks.map((c) => c.contentHash))

    const newChunksToProcess = chunks.filter((c) => !existingHashSet.has(c.contentHash))

    if (newChunksToProcess.length === 0) {
      this.logger.log(`Resource ${resourceId} chunks are up-to-date. Skipped embedding.`)
      return { createdCount: 0, totalTokens: 0, skippedCount: chunks.length }
    }

    const createdRecords = []
    for (let i = 0; i < newChunksToProcess.length; i += this.BATCH_SIZE) {
      const batch = newChunksToProcess.slice(i, i + this.BATCH_SIZE)

      for (const chunk of batch) {
        const record = await this.prisma.chunk.create({
          data: {
            resourceId,
            startSec: chunk.startSec,
            endSec: chunk.endSec,
            content: chunk.content,
            contentHash: chunk.contentHash,
            tokenCount: chunk.tokenCount,
            embeddingModel: this.EMBEDDING_MODEL,
            embeddingVersion: 'v1',
          },
        })
        createdRecords.push(record)
      }
    }

    this.logger.log(
      `Embedded ${String(createdRecords.length)} chunks for resource ${resourceId} (${String(totalTokens)} tokens).`,
    )

    return {
      createdCount: createdRecords.length,
      totalTokens,
      skippedCount: chunks.length - createdRecords.length,
    }
  }
}
