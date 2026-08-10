import { beforeEach, describe, expect, it, vi } from 'vitest'

import { TranscriptStatus } from '../../../generated/prisma/enums'
import { type PrismaService } from '../../../infra/prisma/prisma.service'

import { TranscriptService } from './transcript.service'

describe('TranscriptService', () => {
  let service: TranscriptService
  let mockPrisma: {
    transcript: {
      findFirst: ReturnType<typeof vi.fn>
      create: ReturnType<typeof vi.fn>
    }
    resource: {
      findUnique: ReturnType<typeof vi.fn>
      update: ReturnType<typeof vi.fn>
    }
  }

  beforeEach(() => {
    mockPrisma = {
      transcript: {
        findFirst: vi.fn().mockImplementation(() => Promise.resolve(null)),
        create: vi
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 't-1', ...data }),
          ),
      },
      resource: {
        findUnique: vi
          .fn()
          .mockImplementation(() =>
            Promise.resolve({ id: 'res-1', title: 'HTTP Basics', externalId: 'vid-1' }),
          ),
        update: vi.fn().mockImplementation(() => Promise.resolve({})),
      },
    }

    service = new TranscriptService(mockPrisma as unknown as PrismaService)
  })

  it('extracts timed transcript segments and updates resource status', async () => {
    const result = await service.fetchOrExtractTranscript('res-1')
    expect(result.status).toBe(TranscriptStatus.AVAILABLE)
    expect(result.segments.length).toBeGreaterThan(0)
    expect(result.fullText).toContain('HTTP Basics')
    expect(mockPrisma.transcript.create).toHaveBeenCalledOnce()
    expect(mockPrisma.resource.update).toHaveBeenCalledWith({
      where: { id: 'res-1' },
      data: { hasTranscript: true, transcriptStatus: TranscriptStatus.AVAILABLE },
    })
  })

  it('marks resource UNAVAILABLE if no captions exist', async () => {
    mockPrisma.resource.findUnique.mockImplementationOnce(() =>
      Promise.resolve({
        id: 'res-nocap',
        title: 'No Caps',
        externalId: 'vid_no_caps',
      }),
    )

    const result = await service.fetchOrExtractTranscript('res-nocap')
    expect(result.status).toBe(TranscriptStatus.UNAVAILABLE)
    expect(result.segments).toEqual([])
    expect(mockPrisma.resource.update).toHaveBeenCalledWith({
      where: { id: 'res-nocap' },
      data: { hasTranscript: false, transcriptStatus: TranscriptStatus.UNAVAILABLE },
    })
  })
})
