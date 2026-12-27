import { beforeEach, describe, expect, it, vi } from 'vitest'
import { YoutubeTranscript } from 'youtube-transcript'

import { TranscriptStatus } from '../../../generated/prisma/enums'
import { type PrismaService } from '../../../infra/prisma/prisma.service'

import { TranscriptService } from './transcript.service'

// ---------------------------------------------------------------------------
// Mock the youtube-transcript library at module level
// ---------------------------------------------------------------------------
vi.mock('youtube-transcript', () => ({
  YoutubeTranscript: {
    fetchTranscript: vi.fn(),
  },
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const SYNTHETIC_PHRASES = [
  'Welcome to this tutorial',
  'First, let us examine the core concept',
  'step 1 is to observe the baseline parameters',
  'hands-on demonstration: for example',
  'Notice how following these best practices',
  'will prepare you for the next steps',
]

function containsSyntheticText(text: string): boolean {
  return SYNTHETIC_PHRASES.some((phrase) => text.includes(phrase))
}

function makePrisma(
  overrides: Partial<{
    transcriptFindFirst: unknown
    resourceFindUnique: unknown
    transcriptCreate: unknown
    resourceUpdate: unknown
  }> = {},
) {
  const defaultResource = { id: 'res-uuid-1', title: 'Test Video', externalId: 'real_yt_abc123' }
  return {
    transcript: {
      findFirst: vi
        .fn()
        .mockResolvedValue(
          'transcriptFindFirst' in overrides ? overrides.transcriptFindFirst : null,
        ),
      create: vi
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 't-new', ...data }),
        ),
    },
    resource: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          'resourceFindUnique' in overrides ? overrides.resourceFindUnique : defaultResource,
        ),
      update: vi.fn().mockResolvedValue({}),
    },
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('TranscriptService', () => {
  let mockYoutubeTranscript: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    const mockedModule = vi.mocked(YoutubeTranscript) as unknown as {
      fetchTranscript: ReturnType<typeof vi.fn>
    }
    mockYoutubeTranscript = mockedModule.fetchTranscript
  })

  // =========================================================================
  // TEST 1 — REAL TRANSCRIPT
  // =========================================================================
  describe('TEST 1: Real transcript from YouTube', () => {
    it('returns real transcript text with status AVAILABLE', async () => {
      const realSegments = [
        { offset: 0, duration: 5000, text: 'Hello and welcome to this photography course.' },
        { offset: 5000, duration: 8000, text: 'Today we cover aperture, shutter speed, and ISO.' },
        {
          offset: 13000,
          duration: 6000,
          text: 'Let us look at how exposure triangle works in practice.',
        },
      ]
      mockYoutubeTranscript.mockResolvedValue(realSegments)

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      // Pass a UUID (DB resource ID path)
      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000001')

      expect(result.status).toBe(TranscriptStatus.AVAILABLE)
      expect(result.fullText).toBeTruthy()
      expect(result.fullText).toContain('aperture, shutter speed, and ISO')
      expect(result.segments.length).toBe(3)
      expect(result.fromCache).toBeFalsy()

      // CRITICAL: must not contain any synthetic text
      expect(containsSyntheticText(result.fullText)).toBe(false)
    })
  })

  // =========================================================================
  // TEST 2 — NO TRANSCRIPT
  // =========================================================================
  describe('TEST 2: No transcript available from YouTube', () => {
    it('returns UNAVAILABLE with empty text — no synthetic text generated', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('No captions available for this video'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000002')

      expect(result.status).toBe(TranscriptStatus.UNAVAILABLE)
      expect(result.fullText).toBe('')
      expect(result.segments).toEqual([])

      // CRITICAL: absolutely no synthetic text
      expect(containsSyntheticText(result.fullText)).toBe(false)

      // Resource must be marked UNAVAILABLE in DB
      expect(mockPrisma.resource.update).toHaveBeenCalledWith({
        where: { id: 'res-uuid-1' },
        data: { hasTranscript: false, transcriptStatus: TranscriptStatus.UNAVAILABLE },
      })
    })

    it('returns UNAVAILABLE for "transcript is disabled" error', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('Transcript is disabled for this video'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000003')

      expect(result.status).toBe(TranscriptStatus.UNAVAILABLE)
      expect(result.fullText).toBe('')
      expect(containsSyntheticText(result.fullText)).toBe(false)
    })
  })

  // =========================================================================
  // TEST 3 — TRANSCRIPT RETRIEVAL FAILURE
  // =========================================================================
  describe('TEST 3: Transcript retrieval failure', () => {
    it('handles network failure safely — no crash, no synthetic text', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('Network timeout'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000004')

      // Service must not throw — it degrades gracefully
      expect(result.status).toBe(TranscriptStatus.UNAVAILABLE)
      expect(result.fullText).toBe('')
      expect(result.segments).toEqual([])
      expect(containsSyntheticText(result.fullText)).toBe(false)
    })

    it('handles missing resource gracefully', async () => {
      // Resource does not exist in DB — expect early return, no YouTube call
      const mockPrisma = makePrisma({ resourceFindUnique: null, transcriptFindFirst: null })
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      // Ensure YouTube is not called even if it would succeed
      mockYoutubeTranscript.mockResolvedValue([])

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000005')

      expect(result.status).toBe(TranscriptStatus.UNAVAILABLE)
      expect(result.fullText).toBe('')
      // youtube-transcript must NOT have been called
      expect(mockYoutubeTranscript).not.toHaveBeenCalled()
    })
  })

  // =========================================================================
  // TEST 4 — CACHE HIT
  // =========================================================================
  describe('TEST 4: Cached transcript reuse', () => {
    it('returns cached transcript without calling YouTube API', async () => {
      const cachedData = {
        id: 'cached-t-1',
        resourceId: '00000000-0000-0000-0000-000000000006',
        fullText: 'This is the real cached transcript text about guitar chord progressions.',
        segments: JSON.stringify([
          {
            start: 0,
            end: 10,
            text: 'This is the real cached transcript text about guitar chord progressions.',
          },
        ]),
      }

      const mockPrisma = makePrisma({ transcriptFindFirst: cachedData })
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000006')

      expect(result.status).toBe(TranscriptStatus.AVAILABLE)
      expect(result.fullText).toBe(cachedData.fullText)
      expect(result.fromCache).toBe(true)
      // YouTube API must NOT have been called
      expect(mockYoutubeTranscript).not.toHaveBeenCalled()
    })
  })

  // =========================================================================
  // TEST 5 — SYNTHETIC VIDEO ID GUARD
  // =========================================================================
  describe('TEST 5: Synthetic / mock video IDs', () => {
    const syntheticIds = ['rec_abc123', 'yt_vid_456', 'edu_vid_789', 'mock_yt_0_photography']

    for (const id of syntheticIds) {
      it(`returns UNAVAILABLE for synthetic ID: ${id}`, async () => {
        // Pass the synthetic ID directly (non-UUID, so resource lookup is skipped)
        const mockPrisma = makePrisma()
        const service = new TranscriptService(mockPrisma as unknown as PrismaService)

        const result = await service.fetchOrExtractTranscript(id)

        expect(result.status).toBe(TranscriptStatus.UNAVAILABLE)
        expect(result.fullText).toBe('')
        expect(mockYoutubeTranscript).not.toHaveBeenCalled()
      })
    }
  })

  // =========================================================================
  // TEST 6 — SYNTHETIC TEXT REGRESSION
  // =========================================================================
  describe('TEST 6: Synthetic transcript text regression', () => {
    it('NEVER generates "Welcome to this tutorial..." text', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('No captions'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000007')

      expect(result.fullText).not.toContain('Welcome to this tutorial')
    })

    it('NEVER generates "First, let us examine the core concept" text', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('No captions'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000008')

      expect(result.fullText).not.toContain('First, let us examine the core concept')
    })

    it('NEVER generates "step 1 is to observe the baseline parameters" text', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('disabled'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000009')

      expect(result.fullText).not.toContain('step 1 is to observe')
    })

    it('fullText is always empty string (not null/undefined) when unavailable', async () => {
      mockYoutubeTranscript.mockRejectedValue(new Error('No captions'))

      const mockPrisma = makePrisma()
      const service = new TranscriptService(mockPrisma as unknown as PrismaService)

      const result = await service.fetchOrExtractTranscript('00000000-0000-0000-0000-000000000010')

      expect(result.fullText).toBe('')
      expect(result.fullText).not.toBeNull()
      expect(result.fullText).not.toBeUndefined()
    })
  })
})
