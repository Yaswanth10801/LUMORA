import { Injectable, Logger } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface CitationBlock {
  markerIndex: number
  chunkId: string
  startSec: number
  endSec: number
  sourceTitle: string
}

export interface ParsedCitationResult {
  cleanedText: string
  validCitations: {
    markerIndex: number
    chunkId: string
    quote: string
  }[]
  strippedMarkers: number[]
}

@Injectable()
export class CitationService {
  private readonly logger = new Logger(CitationService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Parses citation markers like [1], [2] from generated text and validates against provided context blocks.
   */
  public parseAndValidateCitations(
    aiResponseText: string,
    providedBlocks: CitationBlock[],
  ): ParsedCitationResult {
    if (!aiResponseText) {
      return { cleanedText: '', validCitations: [], strippedMarkers: [] }
    }

    const blockMap = new Map(providedBlocks.map((b) => [b.markerIndex, b]))
    const maxMarker = providedBlocks.length

    const citationRegex = /\[(\d+)\]/g
    const validCitations: ParsedCitationResult['validCitations'] = []
    const strippedMarkers: number[] = []

    let match: RegExpExecArray | null
    while ((match = citationRegex.exec(aiResponseText)) !== null) {
      const matchGroup = match[1]
      if (!matchGroup) continue

      const markerNum = parseInt(matchGroup, 10)
      const block = blockMap.get(markerNum)
      if (block) {
        validCitations.push({
          markerIndex: markerNum,
          chunkId: block.chunkId,
          quote: `From "${block.sourceTitle}"`,
        })
      } else {
        strippedMarkers.push(markerNum)
        this.logger.warn(
          `Hallucinated citation marker [${String(markerNum)}] detected (max provided: ${String(maxMarker)}). Stripping.`,
        )
      }
    }

    // Strip out hallucinated markers from the clean output text
    let cleanedText = aiResponseText
    for (const invalidMarker of strippedMarkers) {
      const invalidRegex = new RegExp(`\\[${String(invalidMarker)}\\]`, 'g')
      cleanedText = cleanedText.replace(invalidRegex, '')
    }

    return {
      cleanedText: cleanedText.trim(),
      validCitations,
      strippedMarkers,
    }
  }

  /**
   * Persists valid citations to the database linked to a chat message.
   */
  public async persistCitations(
    chatMessageId: string,
    citations: ParsedCitationResult['validCitations'],
  ) {
    if (citations.length === 0) return []

    const created = []
    for (const c of citations) {
      const record = await this.prisma.citation.create({
        data: {
          chatMessageId,
          chunkId: c.chunkId,
          markerIndex: c.markerIndex,
          quote: c.quote,
        },
      })
      created.push(record)
    }
    return created
  }
}
