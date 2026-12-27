import { Injectable } from '@nestjs/common'

import type { TranscriptSegment } from './transcript.service'

export interface CompressionOptions {
  /** Maximum target word count for the condensed transcript (default: 1200 words) */
  maxWords?: number
  /** Minimum segment length to keep */
  minSegmentLength?: number
}

export interface CompressedTranscriptResult {
  compressedText: string
  wordCount: number
  originalWordCount: number
  compressionRatio: number
  keyLandmarks: {
    overview: string
    middleWalkthrough: string
    summary: string
  }
}

/**
 * TranscriptCompressorService
 *
 * Compresses raw YouTube video transcripts down into high-density pedagogical
 * summaries suitable for fast LLM processing without losing instructional signal.
 *
 * Filters out:
 *  - Filler vocalizations ("um", "uh", "you know", "like")
 *  - Sponsorship, like/subscribe callouts, and music cues ("[Music]", "[Applause]")
 *  - Stutters and low-signal repetition
 *
 * Preserves:
 *  - Opening objective & prerequisite framing (first 2-3 minutes)
 *  - Technical explanation markers & concept transitions
 *  - Synthesis & conclusion takeaways
 */
@Injectable()
export class TranscriptCompressorService {
  private static readonly NOISE_PATTERNS = [
    /\[(?:music|applause|laughter|cheering|silence|audio)\]/gi,
    /\b(?:please\s+)?(?:like\s+and\s+subscribe|subscribe\s+to\s+(?:the\s+)?channel|hit\s+the\s+bell|smash\s+that\s+like\s+button)\b/gi,
    /\b(?:today's\s+sponsor|sponsored\s+by|check\s+out\s+the\s+link\s+in\s+the\s+description|patreon|merch)\b/gi,
    /\b(?:um+|uh+|er+|ah+|you\s+know\s+what\s+i\s+mean|sort\s+of|kind\s+of|basically\s+just)\b/gi,
  ]

  compress(
    segmentsOrText: TranscriptSegment[] | string,
    options: CompressionOptions = {},
  ): CompressedTranscriptResult {
    const maxWords = options.maxWords ?? 1200

    // 1. Normalize segments
    let segments: TranscriptSegment[] = []
    if (typeof segmentsOrText === 'string') {
      segments = this.textToSynthesizedSegments(segmentsOrText)
    } else if (Array.isArray(segmentsOrText)) {
      segments = segmentsOrText
    }

    if (segments.length === 0) {
      return {
        compressedText: '',
        wordCount: 0,
        originalWordCount: 0,
        compressionRatio: 1.0,
        keyLandmarks: { overview: '', middleWalkthrough: '', summary: '' },
      }
    }

    const originalFullText = segments.map((s) => s.text).join(' ')
    const originalWordCount = this.countWords(originalFullText)

    // 2. Clean each segment
    const cleanedSegments = segments
      .map((seg) => ({
        ...seg,
        text: this.cleanSegmentText(seg.text),
      }))
      .filter((seg) => seg.text.length > (options.minSegmentLength ?? 6))

    if (cleanedSegments.length === 0) {
      return {
        compressedText: originalFullText.slice(0, 1000),
        wordCount: this.countWords(originalFullText.slice(0, 1000)),
        originalWordCount,
        compressionRatio: 0.1,
        keyLandmarks: { overview: '', middleWalkthrough: '', summary: '' },
      }
    }

    // 3. Extract Pedagogical Landmarks
    const totalDurationSec = cleanedSegments[cleanedSegments.length - 1]?.end ?? 600

    // Overview window: first ~180s (or first 20% of segments)
    const introCutoff = Math.min(180, totalDurationSec * 0.25)
    const introSegments = cleanedSegments.filter((s) => s.start <= introCutoff)

    // Summary window: last ~150s (or last 20% of segments)
    const outroStart = Math.max(introCutoff, totalDurationSec - 150)
    const outroSegments = cleanedSegments.filter((s) => s.end >= outroStart)

    // Middle core segments: between intro and outro
    const middleSegments = cleanedSegments.filter(
      (s) => s.start > introCutoff && s.end < outroStart,
    )

    // 4. Sample high-density segments from middle
    const highDensityMiddle = this.sampleKeyTechnicalSegments(
      middleSegments,
      Math.floor(maxWords * 0.6),
    )

    const introText = introSegments
      .map((s) => s.text)
      .join(' ')
      .trim()
    const middleText = highDensityMiddle
      .map((s) => s.text)
      .join(' ')
      .trim()
    const outroText = outroSegments
      .map((s) => s.text)
      .join(' ')
      .trim()

    // 5. Assemble structured pedagogical digest
    let compressedText = ''
    if (originalWordCount <= maxWords && middleSegments.length === 0) {
      // Short transcript: preserve cleaned stream directly
      compressedText = cleanedSegments.map((s) => s.text).join(' ')
    } else {
      const parts: string[] = []
      if (introText) parts.push(`[Intro]: ${introText}`)
      if (middleText) parts.push(`[Core]: ${middleText}`)
      if (outroText) parts.push(`[Summary]: ${outroText}`)
      compressedText = parts.join('\n\n')
    }

    let wordCount = this.countWords(compressedText)

    // If still slightly over maxWords, truncate middle gracefully
    if (wordCount > maxWords) {
      compressedText = this.truncateToWords(compressedText, maxWords)
      wordCount = this.countWords(compressedText)
    }

    const compressionRatio =
      originalWordCount > 0 ? Number((wordCount / originalWordCount).toFixed(2)) : 1.0

    return {
      compressedText,
      wordCount,
      originalWordCount,
      compressionRatio,
      keyLandmarks: {
        overview: introText.slice(0, 500),
        middleWalkthrough: middleText.slice(0, 800),
        summary: outroText.slice(0, 500),
      },
    }
  }

  private cleanSegmentText(text: string): string {
    let cleaned = text
    for (const pattern of TranscriptCompressorService.NOISE_PATTERNS) {
      cleaned = cleaned.replace(pattern, ' ')
    }
    return cleaned.replace(/\s+/g, ' ').trim()
  }

  private sampleKeyTechnicalSegments(
    segments: TranscriptSegment[],
    maxWordsBudget: number,
  ): TranscriptSegment[] {
    if (segments.length === 0) return []

    // High technical signal markers
    const technicalKeywords = [
      'function',
      'class',
      'component',
      'state',
      'props',
      'effect',
      'async',
      'await',
      'database',
      'query',
      'index',
      'api',
      'route',
      'model',
      'pipeline',
      'import',
      'export',
      'error',
      'test',
      'pattern',
      'architecture',
      'return',
      'const',
      'let',
      'interface',
      'type',
      'lifecycle',
      'compose',
      'vector',
      'embedding',
      'retrieval',
      'rag',
      'context',
      'prompt',
      'llm',
      'token',
      'chunk',
      'memory',
      'cache',
    ]

    // Score segments by technical keyword density
    const scored = segments.map((seg) => {
      const lower = seg.text.toLowerCase()
      let score = 0
      for (const kw of technicalKeywords) {
        if (lower.includes(kw)) score += 1
      }
      return { seg, score }
    })

    // Take top technical segments, keeping chronological order
    const sorted = [...scored].sort((a, b) => b.score - a.score)
    const selected: TranscriptSegment[] = []
    let currentWords = 0

    for (const item of sorted) {
      const segWords = this.countWords(item.seg.text)
      if (currentWords + segWords > maxWordsBudget && selected.length > 5) {
        break
      }
      selected.push(item.seg)
      currentWords += segWords
    }

    // Sort back chronologically by start second
    return selected.sort((a, b) => a.start - b.start)
  }

  private textToSynthesizedSegments(text: string): TranscriptSegment[] {
    const sentences = text
      .split(/(?<=[.?!])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    const segments: TranscriptSegment[] = []
    let curSec = 0
    for (const sentence of sentences) {
      const duration = Math.max(3, Math.round(sentence.length * 0.08))
      segments.push({
        start: curSec,
        end: curSec + duration,
        text: sentence,
      })
      curSec += duration
    }
    return segments
  }

  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter(Boolean).length
  }

  private truncateToWords(text: string, maxWords: number): string {
    const words = text.trim().split(/\s+/)
    if (words.length <= maxWords) return text
    return words.slice(0, maxWords).join(' ') + ' ... [condensed]'
  }
}
