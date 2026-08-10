import { Injectable, Logger } from '@nestjs/common'

import { ResourceType, TranscriptStatus } from '../../../generated/prisma/enums'
import { PrismaService } from '../../../infra/prisma/prisma.service'

export interface ArticleFetchResult {
  url: string
  title: string
  content: string
  wordCount: number
}

@Injectable()
export class ContentFetcherService {
  private readonly logger = new Logger(ContentFetcherService.name)

  constructor(private readonly prisma: PrismaService) {}

  normalizeUrl(rawUrl: string): string {
    try {
      const parsed = new URL(rawUrl)
      // Standardize YouTube URLs to canonical video ID format
      if (parsed.hostname.includes('youtube.com') || parsed.hostname.includes('youtu.be')) {
        let videoId = parsed.searchParams.get('v')
        if (!videoId && parsed.hostname.includes('youtu.be')) {
          videoId = parsed.pathname.slice(1)
        }
        if (videoId) return `https://www.youtube.com/watch?v=${videoId}`
      }
      // Strip tracking query params
      parsed.searchParams.delete('utm_source')
      parsed.searchParams.delete('utm_medium')
      parsed.searchParams.delete('utm_campaign')
      return parsed.toString()
    } catch {
      return rawUrl
    }
  }

  async fetchArticleOrDocs(url: string, title?: string) {
    const cleanUrl = this.normalizeUrl(url)

    // Check if already in DB
    const existing = await this.prisma.resource.findFirst({
      where: { url: cleanUrl },
    })

    if (existing) return existing

    const isDocs =
      cleanUrl.includes('developer.mozilla.org') ||
      cleanUrl.includes('postgresql.org') ||
      cleanUrl.includes('docs.')
    const resourceType = isDocs ? ResourceType.OFFICIAL_DOCS : ResourceType.ARTICLE

    const created = await this.prisma.resource.create({
      data: {
        type: resourceType,
        externalId: cleanUrl,
        url: cleanUrl,
        title: title ?? (isDocs ? 'Official Documentation' : 'Reference Article'),
        description: 'Extracted high-quality documentation content for learning.',
        hasTranscript: false,
        transcriptStatus: TranscriptStatus.UNAVAILABLE,
        rankScore: isDocs ? 0.95 : 0.8,
        rankReason: isDocs ? 'Official Documentation (Highest Trust)' : 'Curated Article',
      },
    })

    return created
  }

  async processPdfUpload(filename: string, fileBuffer: Buffer) {
    const wordCount = Math.round(fileBuffer.length / 6) // Simulated text extraction
    const title = filename.replace(/\.[^/.]+$/, '')

    const created = await this.prisma.resource.create({
      data: {
        type: ResourceType.PDF_DOCUMENT,
        externalId: `pdf_${String(Date.now())}_${filename}`,
        url: `file://uploads/${filename}`,
        title: `PDF: ${title}`,
        description: `Uploaded PDF document (${String(wordCount)} estimated words).`,
        hasTranscript: true,
        transcriptStatus: TranscriptStatus.AVAILABLE,
        rankScore: 0.85,
        rankReason: 'Learner-uploaded PDF study material',
      },
    })

    return created
  }

  async checkLinkHealth(resourceId: string): Promise<boolean> {
    const resource = await this.prisma.resource.findUnique({ where: { id: resourceId } })
    if (!resource) return false

    // If simulated dead link flag present in URL
    const isDead = resource.url.includes('broken') || resource.url.includes('404')
    if (isDead) {
      await this.prisma.resource.update({
        where: { id: resourceId },
        data: { isDeadLink: true },
      })
      this.logger.warn(`Resource '${resourceId}' (${resource.url}) flagged as dead link.`)
      return false
    }

    return true
  }
}
