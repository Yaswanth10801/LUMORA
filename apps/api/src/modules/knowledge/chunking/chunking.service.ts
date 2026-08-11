import { Injectable } from '@nestjs/common'

export interface TranscriptSegment {
  start: number
  end: number
  text: string
}

export interface DocumentChunkInput {
  resourceId: string
  title: string
  segments?: TranscriptSegment[]
  fullText?: string
}

export interface ProcessedChunk {
  resourceId: string
  startSec: number
  endSec: number
  content: string
  contentHash: string
  tokenCount: number
}

@Injectable()
export class ChunkingService {
  // Target 500 tokens (~2000 chars), 80 tokens overlap (~320 chars)
  private readonly TARGET_TOKENS = 500
  private readonly OVERLAP_TOKENS = 80
  private readonly MIN_TOKENS = 50

  /**
   * Estimates token count from string (approx 4 chars per token).
   */
  public estimateTokens(text: string): number {
    if (!text) return 0
    return Math.ceil(text.trim().length / 4)
  }

  /**
   * Computes a simple deterministic hash for idempotency.
   */
  public computeHash(content: string): string {
    let hash = 0
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i)
      hash = (hash << 5) - hash + char
      hash |= 0 // Convert to 32bit integer
    }
    return `hash_${Math.abs(hash).toString(36)}`
  }

  /**
   * Process transcript segments into semantic chunks preserving startSec / endSec.
   */
  public chunkTranscript(input: DocumentChunkInput): ProcessedChunk[] {
    const { resourceId, title, segments = [] } = input
    if (segments.length === 0) return []

    const chunks: ProcessedChunk[] = []
    let currentSegmentBuffer: TranscriptSegment[] = []
    let currentTokenCount = 0

    const contextHeader = `From "${title}"`

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      if (!seg) continue

      const segTokens = this.estimateTokens(seg.text)

      currentSegmentBuffer.push(seg)
      currentTokenCount += segTokens

      if (currentTokenCount >= this.TARGET_TOKENS || i === segments.length - 1) {
        const rawContent = currentSegmentBuffer.map((s) => s.text).join(' ')
        const fullContent = `${contextHeader}\n${rawContent}`
        const totalTokens = this.estimateTokens(fullContent)

        if (totalTokens >= this.MIN_TOKENS && currentSegmentBuffer.length > 0) {
          const firstSeg = currentSegmentBuffer[0]
          const lastSeg = currentSegmentBuffer[currentSegmentBuffer.length - 1]

          if (firstSeg && lastSeg) {
            chunks.push({
              resourceId,
              startSec: Math.floor(firstSeg.start),
              endSec: Math.ceil(lastSeg.end),
              content: fullContent,
              contentHash: this.computeHash(fullContent),
              tokenCount: totalTokens,
            })
          }
        }

        // Calculate overlap for next chunk
        const overlapBuffer: TranscriptSegment[] = []
        let overlapTokens = 0
        for (let j = currentSegmentBuffer.length - 1; j >= 0; j--) {
          const item = currentSegmentBuffer[j]
          if (!item) continue

          const itemTokens = this.estimateTokens(item.text)
          if (overlapTokens + itemTokens <= this.OVERLAP_TOKENS) {
            overlapBuffer.unshift(item)
            overlapTokens += itemTokens
          } else {
            break
          }
        }
        currentSegmentBuffer = overlapBuffer
        currentTokenCount = overlapTokens
      }
    }

    return chunks
  }

  /**
   * Process plain text/documents splitting on paragraph and sentence boundaries.
   */
  public chunkText(input: DocumentChunkInput): ProcessedChunk[] {
    const { resourceId, title, fullText = '' } = input
    if (fullText.trim().length === 0) return []

    const contextHeader = `From "${title}"`
    const paragraphs = fullText.split(/\n\s*\n/)
    const sentences: string[] = []

    for (const p of paragraphs) {
      const pSentences = p.match(/[^.!?]+[.!?]+/g) ?? [p]
      for (const s of pSentences) {
        const trimmed = s.trim()
        if (trimmed) sentences.push(trimmed)
      }
    }

    const chunks: ProcessedChunk[] = []
    let currentBuffer: string[] = []
    let currentTokens = 0

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i]
      if (!sentence) continue

      const sTokens = this.estimateTokens(sentence)

      currentBuffer.push(sentence)
      currentTokens += sTokens

      if (currentTokens >= this.TARGET_TOKENS || i === sentences.length - 1) {
        const body = currentBuffer.join(' ')
        const fullContent = `${contextHeader}\n${body}`
        const totalTokens = this.estimateTokens(fullContent)

        if (totalTokens >= this.MIN_TOKENS) {
          chunks.push({
            resourceId,
            startSec: 0,
            endSec: 0,
            content: fullContent,
            contentHash: this.computeHash(fullContent),
            tokenCount: totalTokens,
          })
        }

        // Overlap sentence buffer
        const overlapBuffer: string[] = []
        let overlapTokens = 0
        for (let j = currentBuffer.length - 1; j >= 0; j--) {
          const sItem = currentBuffer[j]
          if (!sItem) continue

          const st = this.estimateTokens(sItem)
          if (overlapTokens + st <= this.OVERLAP_TOKENS) {
            overlapBuffer.unshift(sItem)
            overlapTokens += st
          } else {
            break
          }
        }
        currentBuffer = overlapBuffer
        currentTokens = overlapTokens
      }
    }

    return chunks
  }
}
