import { Inject, Injectable, Optional } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'
import {
  AiTranscriptRankerService,
  type CandidateWithTranscriptText,
} from '../../content/ranking/ai-transcript-ranker.service'
import { ResourceRankingService } from '../../content/ranking/resource-ranking.service'
import { TranscriptService } from '../../content/transcript/transcript.service'
import { YouTubeService } from '../../content/youtube/youtube.service'

import { resolveTopicVideo } from './topic-videos'

import type { VideoCandidate } from '../../content/ranking/video-selection-analysis.types'

export interface MappedResourceItem {
  id: string
  title: string
  url: string
  thumbnailUrl: string | null
  channelName: string | null
  durationSeconds: number
  viewCount: number
  coverageScore: number
  confidenceScore: number
  evidence: string
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

@Injectable()
export class ResourceSkillMatcherService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(YouTubeService) private readonly youtubeService: YouTubeService,
    @Optional()
    @Inject(ResourceRankingService)
    private readonly rankingService?: ResourceRankingService,
    @Optional()
    @Inject(TranscriptService)
    private readonly transcriptService?: TranscriptService,
    @Optional()
    @Inject(AiTranscriptRankerService)
    private readonly aiTranscriptRanker?: AiTranscriptRankerService,
  ) {}

  /**
   * Retrieves mapped learning resources for a skill, querying YouTube dynamically if needed.
   */
  async getResourcesForSkill(
    skillSlugOrId: string,
    skillFallback?: { name?: string; description?: string; subject?: string },
    moduleIndex = 1,
    goalTitle?: string,
    moduleTitle?: string,
  ): Promise<MappedResourceItem[]> {
    const isId = UUID_REGEX.test(skillSlugOrId)
    const whereClause = isId
      ? { OR: [{ id: skillSlugOrId }, { slug: skillSlugOrId }] }
      : { slug: skillSlugOrId }

    let skill = await this.prisma.skill.findFirst({
      where: whereClause,
      include: {
        resourceMappings: {
          include: { resource: true },
          orderBy: { coverageScore: 'desc' },
          take: 6,
        },
      },
    })

    // If skill does not exist in DB yet, auto-create it so YouTube search & mappings can attach!
    if (!skill) {
      const cleanName =
        skillFallback?.name ??
        skillSlugOrId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      const subject = skillFallback?.subject ?? goalTitle ?? 'Technology'
      const domain = goalTitle ?? 'Technology'

      try {
        skill = await this.prisma.skill.create({
          data: {
            slug: skillSlugOrId,
            name: cleanName,
            description:
              skillFallback?.description ??
              `Core principles, practical implementation, and best practices for ${cleanName}.`,
            domain,
            subject,
            difficulty: 2,
            estimatedMinutes: 30,
            learningObjectives: [`Master the core fundamentals of ${cleanName}`],
          },
          include: {
            resourceMappings: {
              include: { resource: true },
              orderBy: { coverageScore: 'desc' },
              take: 6,
            },
          },
        })
      } catch {
        skill = await this.prisma.skill.findFirst({
          where: whereClause,
          include: {
            resourceMappings: {
              include: { resource: true },
              orderBy: { coverageScore: 'desc' },
              take: 6,
            },
          },
        })
      }
    }

    if (!skill) return []

    // If mappings exist in database, return them if they meet duration standards (>= 20 min)
    if (skill.resourceMappings.length > 0) {
      const valid = skill.resourceMappings
        .filter((m) => m.resource.durationSeconds >= 1200)
        .map((m) => ({
          id: m.resource.id,
          title: m.resource.title,
          url: m.resource.url,
          thumbnailUrl: m.resource.thumbnailUrl,
          channelName: m.resource.channelName,
          durationSeconds: m.resource.durationSeconds,
          viewCount: Number(m.resource.viewCount ?? 0),
          coverageScore: m.coverageScore,
          confidenceScore: m.confidenceScore,
          evidence: m.evidence ?? `Direct pedagogical coverage of ${skill.name}`,
        }))
      if (valid.length > 0) {
        return valid
      }
    }

    // Otherwise, discover candidate YouTube resources on-the-fly
    try {
      const cleanGoal = (goalTitle && goalTitle.length > 0 ? goalTitle : skill.domain)
        .replace(/^personalized:\s*/i, '')
        .trim()
      const cleanSkill = (skill.name || skillSlugOrId)
        .replace(/^(?:phase|module)\s*\d*[:\-–]?\s*/i, '')
        .trim()
      const cleanSubject =
        skill.subject && typeof skill.subject === 'string' && skill.subject !== 'undefined'
          ? skill.subject.trim()
          : ''
      const cleanMod = moduleTitle
        ? moduleTitle.replace(/^(?:phase|module)\s*\d*[:\-–]?\s*/i, '').trim()
        : ''

      const searchTerms = [
        cleanGoal,
        cleanMod || cleanSkill,
        cleanSubject,
        'full course tutorial deep dive English',
      ]
        .filter(Boolean)
        .join(' ')

      const ytResults = await this.youtubeService.searchVideos(searchTerms, {
        maxResults: 6,
        estimatedMinutes: 25,
      })

      // Rank candidate videos using multi-factor video selection analysis
      let orderedResults = ytResults
      const analysisMap = new Map<
        string,
        { coverageScore: number; confidenceScore: number; reason: string }
      >()

      if (this.rankingService && ytResults.length > 0) {
        const intent = this.rankingService.extractLearningIntent({
          skillName: skill.name,
          skillSubject: skill.subject,
          skillDescription: skill.description,
          learningObjectives: Array.isArray(skill.learningObjectives)
            ? (skill.learningObjectives as string[])
            : [],
          domain: skill.domain,
          availableMinutes: skill.estimatedMinutes,
        })

        const candidates: VideoCandidate[] = ytResults.map((yt) => ({
          id: yt.id,
          title: yt.title,
          description: yt.description,
          channelName: yt.channelName,
          viewCount: yt.viewCount,
          likeCount: yt.likeCount,
          durationSeconds: yt.durationSeconds,
          publishedAt: yt.publishedAt,
          hasTranscript: true,
          domain: skill.domain,
          embeddable: yt.embeddable,
        }))

        const rankingRes = await this.rankingService.analyzeAndRankCandidates(candidates, intent, {
          currentSkillName: skill.name,
          currentSkillSlug: skill.slug,
          availableMinutes: skill.estimatedMinutes,
        })

        for (const item of rankingRes.ranked) {
          analysisMap.set(item.videoId, {
            coverageScore: Number((item.objectiveCoverage / 100).toFixed(2)),
            confidenceScore: Number((item.relevanceScore / 100).toFixed(2)),
            reason: item.reason,
          })
        }

        // Stage 1 initial ordering from metadata
        orderedResults = rankingRes.ranked
          .map((r) => ytResults.find((y) => y.id === r.videoId))
          .filter((y): y is NonNullable<typeof y> => Boolean(y))

        // STAGE 2 & 3: Deep AI Transcript Re-Ranking for Top Candidates
        const transcriptService = this.transcriptService
        const aiTranscriptRanker = this.aiTranscriptRanker
        if (transcriptService && aiTranscriptRanker && rankingRes.ranked.length > 1) {
          try {
            const topCandidates = rankingRes.ranked.slice(0, 3)
            const transcriptMap = new Map<string, string>()

            await Promise.allSettled(
              topCandidates.map(async (item) => {
                try {
                  const fetched = await transcriptService.fetchOrExtractTranscript(item.videoId)
                  if (fetched.fullText && fetched.fullText.trim().length > 0) {
                    transcriptMap.set(item.videoId, fetched.fullText)
                  }
                } catch {
                  // Fallback: leave empty
                }
              }),
            )

            const candidatesForAi: CandidateWithTranscriptText[] = topCandidates.flatMap((tr) => {
              const base = candidates.find((c) => c.id === tr.videoId)
              if (!base) return []
              const rawTranscript = transcriptMap.get(tr.videoId)
              return [
                {
                  ...base,
                  rawTranscript: rawTranscript ?? undefined,
                },
              ]
            })

            const aiDecision = await aiTranscriptRanker.rankWithCompressedTranscripts(
              candidatesForAi,
              {
                currentSkillName: skill.name,
                currentSkillSlug: skill.slug,
                learningObjectives: Array.isArray(skill.learningObjectives)
                  ? (skill.learningObjectives as string[])
                  : [],
                domain: skill.domain,
              },
            )

            if (aiDecision.winnerId) {
              const winnerVideo = orderedResults.find((y) => y.id === aiDecision.winnerId)
              if (winnerVideo) {
                analysisMap.set(aiDecision.winnerId, {
                  coverageScore: 0.98,
                  confidenceScore: aiDecision.confidenceScore,
                  reason: aiDecision.pedagogicalReason,
                })
                // Promote AI winner to position 0
                orderedResults = [
                  winnerVideo,
                  ...orderedResults.filter((y) => y.id !== aiDecision.winnerId),
                ]
              }
            }
          } catch {
            // Graceful non-blocking fallback to metadata ranking
          }
        }
      }

      const mapped: MappedResourceItem[] = []
      for (const yt of orderedResults) {
        const fallbackReason = `Matches skill objectives for ${skill.name} (${skill.subject})`
        const analysis = analysisMap.get(yt.id) ?? {
          coverageScore: 0.88,
          confidenceScore: 0.85,
          reason: fallbackReason,
        }

        // Upsert resource in DB to avoid race conditions with parallel execution
        const resource = await this.prisma.resource.upsert({
          where: {
            type_externalId: {
              type: 'YOUTUBE',
              externalId: yt.id,
            },
          },
          update: {
            title: yt.title,
            thumbnailUrl: yt.thumbnailUrl,
            channelName: yt.channelName,
            durationSeconds: yt.durationSeconds,
            viewCount: BigInt(yt.viewCount),
            likeCount: BigInt(yt.likeCount),
            rankScore: analysis.confidenceScore,
            rankReason: analysis.reason,
          },
          create: {
            type: 'YOUTUBE',
            externalId: yt.id,
            url: yt.url,
            title: yt.title,
            description: yt.description,
            thumbnailUrl: yt.thumbnailUrl,
            channelName: yt.channelName,
            durationSeconds: yt.durationSeconds,
            viewCount: BigInt(yt.viewCount),
            likeCount: BigInt(yt.likeCount),
            publishedAt: yt.publishedAt,
            qualityScore: 0.85,
            rankScore: analysis.confidenceScore,
            rankReason: analysis.reason,
          },
        })

        // Create mapping with analyzed coverage and confidence
        await this.prisma.resourceSkillMapping.upsert({
          where: {
            resourceId_skillId: {
              resourceId: resource.id,
              skillId: skill.id,
            },
          },
          update: {
            coverageScore: analysis.coverageScore,
            confidenceScore: analysis.confidenceScore,
            evidence: analysis.reason,
          },
          create: {
            resourceId: resource.id,
            skillId: skill.id,
            coverageScore: analysis.coverageScore,
            confidenceScore: analysis.confidenceScore,
            evidence: analysis.reason,
          },
        })

        mapped.push({
          id: resource.id,
          title: resource.title,
          url: resource.url,
          thumbnailUrl: resource.thumbnailUrl,
          channelName: resource.channelName,
          durationSeconds: resource.durationSeconds,
          viewCount: Number(resource.viewCount ?? 0),
          coverageScore: analysis.coverageScore,
          confidenceScore: analysis.confidenceScore,
          evidence: analysis.reason,
        })
      }

      return mapped
    } catch (err) {
      console.warn('[ResourceSkillMatcher] Fallback mock recommendations:', err)
      const topicVideo = resolveTopicVideo(
        `${skill.name} ${skill.subject} ${skill.domain}`,
        moduleIndex,
        skill.name,
      )
      const fallbackResource = await this.prisma.resource
        .upsert({
          where: {
            type_externalId: {
              type: 'YOUTUBE',
              externalId: `fallback-${skill.slug}`,
            },
          },
          update: {},
          create: {
            type: 'YOUTUBE',
            externalId: `fallback-${skill.slug}`,
            url: topicVideo.url,
            title: topicVideo.title,
            thumbnailUrl: topicVideo.thumbnailUrl,
            channelName: topicVideo.channel,
            durationSeconds: topicVideo.durationSec,
            viewCount: BigInt(450000),
            qualityScore: 0.92,
          },
        })
        .catch(() => null)

      return [
        {
          id: fallbackResource?.id ?? 'a0000000-0000-0000-0000-000000000001',
          title: topicVideo.title,
          url: topicVideo.url,
          thumbnailUrl: topicVideo.thumbnailUrl,
          channelName: topicVideo.channel,
          durationSeconds: topicVideo.durationSec,
          viewCount: 450000,
          coverageScore: 0.92,
          confidenceScore: 0.89,
          evidence: `High authority match covering ${skill.name}`,
        },
      ]
    }
  }
}
