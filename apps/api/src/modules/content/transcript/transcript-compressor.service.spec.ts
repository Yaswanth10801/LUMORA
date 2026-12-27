import { describe, expect, it } from 'vitest'

import { TranscriptCompressorService } from './transcript-compressor.service'

import type { TranscriptSegment } from './transcript.service'

describe('TranscriptCompressorService', () => {
  const service = new TranscriptCompressorService()

  it('strips filler noise, subscribe plugs, and music markers', () => {
    const rawSegments: TranscriptSegment[] = [
      {
        start: 0,
        end: 15,
        text: 'Welcome back guys! [Music] Today we are learning Jetpack Compose state hoisting.',
      },
      {
        start: 16,
        end: 30,
        text: 'Please like and subscribe to the channel and hit the bell for more tutorials.',
      },
      {
        start: 31,
        end: 60,
        text: 'Um, basically just remember that mutableStateOf allows the runtime to track changes.',
      },
      {
        start: 61,
        end: 90,
        text: 'In summary, hoisting state makes your composables reusable and testable.',
      },
    ]

    const result = service.compress(rawSegments, { maxWords: 500 })

    expect(result.compressedText).toContain('Jetpack Compose state hoisting')
    expect(result.compressedText).toContain('mutableStateOf')
    expect(result.compressedText).not.toContain('[Music]')
    expect(result.compressedText).not.toContain('like and subscribe')
    expect(result.wordCount).toBeLessThan(result.originalWordCount)
  })

  it('condenses a long transcript down within word limits', () => {
    const longSegments: TranscriptSegment[] = Array.from({ length: 80 }).map((_, i) => ({
      start: i * 15,
      end: (i + 1) * 15,
      text: `Step ${String(i + 1)}: Here we define our function and implement the vector search query pipeline with index and error handling.`,
    }))

    const result = service.compress(longSegments, { maxWords: 200 })

    expect(result.wordCount).toBeLessThanOrEqual(250)
    expect(result.compressionRatio).toBeLessThan(0.7)
    expect(result.keyLandmarks.overview.length).toBeGreaterThan(0)
  })

  it('handles empty segments safely without crashing', () => {
    const result = service.compress([], { maxWords: 500 })
    expect(result.compressedText).toBe('')
    expect(result.wordCount).toBe(0)
  })
})
