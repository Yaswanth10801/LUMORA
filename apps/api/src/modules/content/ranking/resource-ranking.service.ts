import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

import { IntentAnalyzer } from './intent-analyzer'
import { VideoSelectionAnalysisService } from './video-selection-analysis.service'
import {
  AUTHORIZED_CHANNELS,
  DEFAULT_RANKING_WEIGHTS,
  type LearnerContext,
  type RankingWeights,
  type UserLearningIntent,
  type VideoAnalysisResult,
  type VideoCandidate,
} from './video-selection-analysis.types'

export interface RankingCandidate {
  id: string
  title: string
  description?: string | null
  channelName?: string | null
  viewCount: number
  likeCount: number
  durationSeconds: number
  publishedAt?: Date | null
  hasTranscript: boolean
  domain?: string
  tags?: string[]
  language?: string
  transcriptText?: string | null
}

@Injectable()
export class ResourceRankingService {
  private readonly analysisService: VideoSelectionAnalysisService

  constructor(private readonly prisma: PrismaService) {
    this.analysisService = new VideoSelectionAnalysisService()
  }

  getDomainHalfLifeYears(domain?: string): number {
    if (!domain) return 5
    const lower = domain.toLowerCase()
    if (
      lower.includes('frontend') ||
      lower.includes('react') ||
      lower.includes('javascript') ||
      lower.includes('framework') ||
      lower.includes('ai') ||
      lower.includes('llm')
    ) {
      return 1.5 // High volatility
    }
    if (
      lower.includes('database') ||
      lower.includes('sql') ||
      lower.includes('algorithm') ||
      lower.includes('cs') ||
      lower.includes('c++') ||
      lower.includes('math')
    ) {
      return 10.0 // Low volatility
    }
    return 5.0
  }

  /**
   * Compatibility scoring method maintained for legacy tests and callers.
   */
  scoreCandidate(
    candidate: RankingCandidate,
    targetEstMinutes = 20,
  ): { score: number; reason: string } {
    // 1. View count log-scaled (15%)
    const viewScore = Math.min(Math.log10(Math.max(candidate.viewCount, 1)) / 7, 1.0) * 0.15

    // 2. Like ratio (15%)
    const rawLikeRatio = candidate.viewCount > 0 ? candidate.likeCount / candidate.viewCount : 0.05
    const likeScore = Math.min(rawLikeRatio / 0.08, 1.0) * 0.15

    // 3. Channel authority allowlist (20%)
    const channelNameStr = candidate.channelName ?? ''
    const channelLower = channelNameStr.toLowerCase()
    const isAuthorized = AUTHORIZED_CHANNELS.some((c) => channelLower.includes(c))
    const channelScore = isAuthorized ? 0.2 : 0.05

    // 4. Recency weighted by domain volatility (20%)
    const ageYears = candidate.publishedAt
      ? (Date.now() - new Date(candidate.publishedAt).getTime()) / (365 * 24 * 60 * 60 * 1000)
      : 2
    const halfLife = this.getDomainHalfLifeYears(candidate.domain)
    const recencyScore = Math.pow(0.5, ageYears / halfLife) * 0.2

    // 5. Duration match (10%)
    const targetSec = targetEstMinutes * 60
    const durationRatio =
      candidate.durationSeconds > 0
        ? Math.min(candidate.durationSeconds, targetSec) /
          Math.max(candidate.durationSeconds, targetSec)
        : 0.5
    const durationScore = durationRatio * 0.1

    // 6. Transcript availability (10%)
    const transcriptScore = candidate.hasTranscript ? 0.1 : 0.02

    // 7. Title relevance (10%)
    const titleScore = candidate.title.length > 5 ? 0.1 : 0.05

    const totalScore = Number(
      (
        viewScore +
        likeScore +
        channelScore +
        recencyScore +
        durationScore +
        transcriptScore +
        titleScore
      ).toFixed(3),
    )

    const reasons: string[] = []
    if (isAuthorized) reasons.push(`High authority channel (${channelNameStr})`)
    if (candidate.hasTranscript) reasons.push('Transcript available for AI tutor')
    if (durationRatio > 0.7)
      reasons.push(`Ideal duration match (${String(Math.round(candidate.durationSeconds / 60))}m)`)
    if (recencyScore > 0.15) reasons.push('Up-to-date for domain half-life')

    const reasonStr = reasons.length > 0 ? reasons.join('; ') : 'Relevance match'

    return { score: totalScore, reason: reasonStr }
  }

  /**
   * Compatibility rank and select method.
   */
  async rankAndSelectBest(
    candidates: RankingCandidate[],
    targetEstMinutes = 20,
    intent?: UserLearningIntent,
    learner?: LearnerContext,
  ): Promise<{
    best: RankingCandidate
    score: number
    reason: string
    analysis?: VideoAnalysisResult
  }> {
    if (candidates.length === 0) {
      throw new Error('No candidate resources provided to rank.')
    }

    // If full intent is available, run multi-factor video selection analysis
    if (intent) {
      const videoCandidates: VideoCandidate[] = candidates.map((c) => ({
        ...c,
        embeddable: true,
      }))

      const response = this.analysisService.rankCandidates(
        videoCandidates,
        intent,
        learner ?? {},
        DEFAULT_RANKING_WEIGHTS,
      )

      const winnerCand = candidates.find((c) => c.id === response.best.videoId) ?? candidates[0]
      if (!winnerCand) {
        throw new Error('No candidate resources provided to rank.')
      }

      await this.prisma.resource.updateMany({
        where: { id: winnerCand.id },
        data: {
          rankScore: response.best.overallScore / 100,
          rankReason: response.best.reason,
        },
      })

      return {
        best: winnerCand,
        score: response.best.overallScore / 100,
        reason: response.best.reason,
        analysis: response.best,
      }
    }

    // Default heuristic scoring for legacy compatibility
    const scored = candidates.map((c) => {
      const { score, reason } = this.scoreCandidate(c, targetEstMinutes)
      return { candidate: c, score, reason }
    })

    scored.sort((a, b) => b.score - a.score)

    const winner = scored[0]
    if (!winner) {
      throw new Error('Ranking candidate selection failed.')
    }

    // Save score and reason in DB
    await this.prisma.resource.updateMany({
      where: { id: winner.candidate.id },
      data: {
        rankScore: winner.score,
        rankReason: winner.reason,
      },
    })

    return {
      best: winner.candidate,
      score: winner.score,
      reason: winner.reason,
    }
  }

  /**
   * Comprehensive Video Selection Analysis Engine.
   * Analyzes candidates based on learner intent, objective coverage, learner level,
   * curriculum progression, content quality, transcript depth, duration, and language.
   */
  async analyzeAndRankCandidates(
    candidates: VideoCandidate[],
    intent: UserLearningIntent,
    learner: LearnerContext = {},
    weights?: Partial<RankingWeights>,
  ) {
    const result = this.analysisService.rankCandidates(candidates, intent, learner, weights)

    // Persist scores in DB
    for (const item of result.ranked) {
      try {
        await this.prisma.resource.updateMany({
          where: { externalId: item.videoId },
          data: {
            rankScore: item.overallScore / 100,
            rankReason: item.reason,
          },
        })
      } catch {
        // Fallthrough if update fails
      }
    }

    return result
  }

  /**
   * Helper to extract user learning intent from arbitrary prompts or skill info.
   */
  extractLearningIntent(
    input: Parameters<typeof IntentAnalyzer.extractIntent>[0],
  ): UserLearningIntent {
    return IntentAnalyzer.extractIntent(input)
  }
}
