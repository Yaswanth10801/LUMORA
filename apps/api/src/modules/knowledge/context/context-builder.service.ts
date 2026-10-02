import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'
import { HybridSearchResult } from '../search/hybrid-search.service'

export interface AssembledContext {
  formattedBlocks: string
  citedChunks: {
    markerIndex: number
    chunkId: string
    startSec: number
    endSec: number
    sourceTitle: string
  }[]
  userMemoriesText: string
  totalTokens: number
}

@Injectable()
export class ContextBuilderService {
  private readonly MAX_CONTEXT_TOKENS = 4000

  constructor(private readonly prisma: PrismaService) {}

  public formatSecToMin(seconds: number): string {
    const min = Math.floor(seconds / 60)
    const sec = Math.floor(seconds % 60)
    return `${String(min)}:${sec < 10 ? '0' : ''}${String(sec)}`
  }

  public async assembleContext(
    userId: string | undefined,
    searchResults: HybridSearchResult[],
  ): Promise<AssembledContext> {
    const citedChunks: AssembledContext['citedChunks'] = []
    const blockLines: string[] = []
    let currentTokens = 0

    for (let i = 0; i < searchResults.length; i++) {
      const item = searchResults[i]
      if (!item) continue

      const markerIndex = i + 1

      const timeSpan =
        item.endSec > 0
          ? ` (${this.formatSecToMin(item.startSec)}–${this.formatSecToMin(item.endSec)})`
          : ''

      const header = `[${String(markerIndex)}] From "${item.sourceTitle ?? 'Learning Resource'}"${timeSpan}`
      const block = `${header}\n${item.content}\n`
      const blockTokens = Math.ceil(block.length / 4)

      if (currentTokens + blockTokens > this.MAX_CONTEXT_TOKENS) {
        break
      }

      blockLines.push(block)
      currentTokens += blockTokens

      citedChunks.push({
        markerIndex,
        chunkId: item.chunkId,
        startSec: item.startSec,
        endSec: item.endSec,
        sourceTitle: item.sourceTitle ?? 'Learning Resource',
      })
    }

    // Ingest up to 3 user memories if userId is provided
    let userMemoriesText = ''

    if (userId) {
      try {
        const memories = await this.prisma.learningMemory.findMany({
          where: { userId },
          take: 3,
          orderBy: { confidence: 'desc' },
        })

        if (memories && memories.length > 0) {
          userMemoriesText =
            'User Background & Memory:\n' +
            memories.map((m) => `- [${m.category}] ${m.content}`).join('\n') +
            '\n'
        }
      } catch (err) {
        console.warn('[ContextBuilder Memory Lookup Notice]', err)
      }
    }

    return {
      formattedBlocks: blockLines.join('\n'),
      citedChunks,
      userMemoriesText,
      totalTokens: currentTokens,
    }
  }
}
