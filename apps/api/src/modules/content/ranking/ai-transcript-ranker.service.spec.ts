import { describe, expect, it, vi } from 'vitest'

import { TranscriptCompressorService } from '../transcript/transcript-compressor.service'

import { AiTranscriptRankerService } from './ai-transcript-ranker.service'

import type { ProviderCallService } from '../../ai/providers/provider-call.service'

describe('AiTranscriptRankerService', () => {
  const compressor = new TranscriptCompressorService()

  it('selects single candidate immediately with high confidence', async () => {
    const ranker = new AiTranscriptRankerService(compressor)
    const result = await ranker.rankWithCompressedTranscripts(
      [
        {
          id: 'vid-1',
          title: 'Jetpack Compose Tutorial',
          durationSeconds: 1200,
          viewCount: 1000,
          likeCount: 100,
          hasTranscript: true,
        },
      ],
      { currentSkillName: 'Jetpack Compose', userLevel: 'BEGINNER' },
    )

    expect(result.winnerId).toBe('vid-1')
    expect(result.confidenceScore).toBeGreaterThanOrEqual(0.85)
  })

  it('falls back to deterministic ranking when LLM is unavailable', async () => {
    const ranker = new AiTranscriptRankerService(compressor)

    const candidates = [
      {
        id: 'vid-shallow',
        title: 'Top 10 Android Tips in 2026',
        durationSeconds: 300,
        viewCount: 5000,
        likeCount: 200,
        hasTranscript: true,
        channelName: 'Random Creator',
        compressedTranscript: 'Hello guys today we talk about 10 random tips for your phone.',
      },
      {
        id: 'vid-deep',
        title: 'Jetpack Compose State Management Deep Dive',
        durationSeconds: 1500,
        viewCount: 20000,
        likeCount: 1500,
        hasTranscript: true,
        channelName: 'Philipp Lackner',
        compressedTranscript:
          'In this Jetpack Compose state management tutorial, we build a ViewModel with StateFlow and demonstrate Jetpack Compose state hoisting step-by-step.',
      },
    ]

    const result = await ranker.rankWithCompressedTranscripts(candidates, {
      currentSkillName: 'Jetpack Compose state',
      userLevel: 'INTERMEDIATE',
    })

    expect(result.winnerId).toBe('vid-deep')
    expect(result.confidenceScore).toBeGreaterThan(0.7)
    expect(result.usedAiLlm).toBe(false)
  })

  it('uses LLM when provider is available and returns structured winner', async () => {
    const mockProviderCalls: Partial<ProviderCallService> = {
      call: vi.fn().mockResolvedValue({
        value: {
          content: JSON.stringify({
            winnerId: 'vid-2',
            confidenceScore: 0.94,
            pedagogicalReason:
              'Selected because this video demonstrates complete ViewModel integration matching your intermediate level.',
            rankings: [
              { videoId: 'vid-2', score: 95, pedagogicalFit: 'EXCELLENT', notes: 'Perfect pacing' },
              { videoId: 'vid-1', score: 50, pedagogicalFit: 'POOR', notes: 'Too brief' },
            ],
          }),
        },
        provider: 'openrouter',
        retryCount: 0,
      }),
    }

    const ranker = new AiTranscriptRankerService(
      compressor,
      mockProviderCalls as ProviderCallService,
    )

    const candidates = [
      {
        id: 'vid-1',
        title: 'Compose in 60 seconds',
        durationSeconds: 60,
        viewCount: 100,
        likeCount: 10,
        hasTranscript: true,
        compressedTranscript: 'Short tip.',
      },
      {
        id: 'vid-2',
        title: 'Compose Full Course',
        durationSeconds: 1800,
        viewCount: 1000,
        likeCount: 100,
        hasTranscript: true,
        compressedTranscript: 'Comprehensive walkthrough.',
      },
    ]

    const result = await ranker.rankWithCompressedTranscripts(candidates, {
      currentSkillName: 'Jetpack Compose',
      userLevel: 'INTERMEDIATE',
    })

    expect(result.winnerId).toBe('vid-2')
    expect(result.confidenceScore).toBe(0.94)
    expect(result.usedAiLlm).toBe(true)
    expect(result.pedagogicalReason).toContain('ViewModel integration')
  })
})
