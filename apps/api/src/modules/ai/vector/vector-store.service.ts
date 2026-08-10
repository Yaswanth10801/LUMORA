import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import type { Prisma } from '../../../generated/prisma/client'

export interface VectorSearchResult {
  externalId: string
  score: number
  metadata?: unknown
}

@Injectable()
export class VectorStoreService {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(input: {
    tenantId: string
    namespace: string
    externalId: string
    userId?: string
    model: string
    embedding: number[]
    metadata?: unknown
  }): Promise<void> {
    await this.prisma.aiVector.upsert({
      where: {
        tenantId_namespace_externalId: {
          tenantId: input.tenantId,
          namespace: input.namespace,
          externalId: input.externalId,
        },
      },
      update: {
        model: input.model,
        dimensions: input.embedding.length,
        embedding: input.embedding as Prisma.InputJsonValue,
        ...(input.metadata === undefined
          ? {}
          : { metadata: input.metadata as Prisma.InputJsonValue }),
      },
      create: {
        tenantId: input.tenantId,
        namespace: input.namespace,
        externalId: input.externalId,
        ...(input.userId === undefined ? {} : { user: { connect: { id: input.userId } } }),
        model: input.model,
        dimensions: input.embedding.length,
        embedding: input.embedding as Prisma.InputJsonValue,
        ...(input.metadata === undefined
          ? {}
          : { metadata: input.metadata as Prisma.InputJsonValue }),
      },
    })
  }

  async search(input: {
    tenantId: string
    namespace: string
    embedding: number[]
    limit?: number
  }): Promise<VectorSearchResult[]> {
    const rows = await this.prisma.aiVector.findMany({
      where: { tenantId: input.tenantId, namespace: input.namespace },
      take: 500,
    })

    return rows
      .map((row) => ({
        externalId: row.externalId,
        score: cosine(input.embedding, row.embedding as number[]),
        ...(row.metadata === null ? {} : { metadata: row.metadata }),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, input.limit ?? 10)
  }
}

function cosine(a: readonly number[], b: readonly number[]): number {
  let dot = 0
  let aMagnitude = 0
  let bMagnitude = 0
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    const left = a[index] ?? 0
    const right = b[index] ?? 0
    dot += left * right
    aMagnitude += left * left
    bMagnitude += right * right
  }
  return dot / ((Math.sqrt(aMagnitude) || 1) * (Math.sqrt(bMagnitude) || 1))
}
