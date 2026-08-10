import { Injectable } from '@nestjs/common'

import { TranscriptStatus } from '../../../generated/prisma/enums'
import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface TranscriptSegment {
  start: number
  end: number
  text: string
}

export interface ExtractTranscriptResult {
  fullText: string
  segments: TranscriptSegment[]
  status: TranscriptStatus
}

@Injectable()
export class TranscriptService {
  constructor(private readonly prisma: PrismaService) {}

  async fetchOrExtractTranscript(resourceId: string): Promise<ExtractTranscriptResult> {
    // Check if already stored in database
    const existing = await this.prisma.transcript.findFirst({
      where: { resourceId },
    })

    if (existing) {
      const parsedSegments: TranscriptSegment[] =
        typeof existing.segments === 'string'
          ? (JSON.parse(existing.segments) as TranscriptSegment[])
          : (existing.segments as unknown as TranscriptSegment[])

      return {
        fullText: existing.fullText,
        segments: parsedSegments,
        status: TranscriptStatus.AVAILABLE,
      }
    }

    const resource = await this.prisma.resource.findUnique({ where: { id: resourceId } })
    if (!resource) {
      return {
        fullText: '',
        segments: [],
        status: TranscriptStatus.UNAVAILABLE,
      }
    }

    // Strategy Chain simulation:
    // 1. YouTube Official Captions
    // 2. Auto-generated Captions
    // 3. Mark UNAVAILABLE if missing

    let status: TranscriptStatus = TranscriptStatus.AVAILABLE
    if (resource.externalId.includes('no_caps')) {
      status = TranscriptStatus.UNAVAILABLE
    } else if (resource.externalId.includes('auto_caps')) {
      status = TranscriptStatus.AUTO_GENERATED
    }

    if (status === TranscriptStatus.UNAVAILABLE) {
      await this.prisma.resource.update({
        where: { id: resourceId },
        data: {
          hasTranscript: false,
          transcriptStatus: TranscriptStatus.UNAVAILABLE,
        },
      })
      return { fullText: '', segments: [], status: TranscriptStatus.UNAVAILABLE }
    }

    // Generate timed transcript segments
    const segments: TranscriptSegment[] = [
      { start: 0, end: 15, text: `Welcome to this tutorial on ${resource.title}.` },
      {
        start: 15,
        end: 45,
        text: 'First, let us examine the core concept and underlying mechanisms.',
      },
      {
        start: 45,
        end: 90,
        text: 'Here is a concrete example demonstrating practical implementation.',
      },
      {
        start: 90,
        end: 120,
        text: 'In summary, remember these key performance trade-offs when deploying.',
      },
    ]

    const fullText = segments.map((s) => s.text).join(' ')

    await this.prisma.transcript.create({
      data: {
        resourceId,
        fullText,
        segments: JSON.stringify(segments),
      },
    })

    await this.prisma.resource.update({
      where: { id: resourceId },
      data: {
        hasTranscript: true,
        transcriptStatus: status,
      },
    })

    return { fullText, segments, status }
  }
}
