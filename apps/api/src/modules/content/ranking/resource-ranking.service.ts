import { Injectable } from '@nestjs/common'

import { PrismaService } from '../../../infra/prisma/prisma.service'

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
}

const AUTHORIZED_CHANNELS = [
  'freecodecamp',
  'bytebytego',
  'fireship',
  'academind',
  'traversy media',
  'hussein nasser',
  'mit opencourseware',
  'web.dev',
  'mdn web docs',
  'postgresql documentation',
]

@Injectable()
export class ResourceRankingService {
  constructor(private readonly prisma: PrismaService) {}

  getDomainHalfLifeYears(domain?: string): number {
    if (!domain) return 5
    const lower = domain.toLowerCase()
    if (
      lower.includes('frontend') ||
      lower.includes('react') ||
      lower.includes('javascript') ||
      lower.includes('framework')
    ) {
      return 1.5 // High volatility
    }
    if (
      lower.includes('database') ||
      lower.includes('sql') ||
      lower.includes('algorithm') ||
      lower.includes('cs')
    ) {
      return 10.0 // Low volatility
    }
    return 5.0
  }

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

  async rankAndSelectBest(
    candidates: RankingCandidate[],
    targetEstMinutes = 20,
  ): Promise<{ best: RankingCandidate; score: number; reason: string }> {
    if (candidates.length === 0) {
      throw new Error('No candidate resources provided to rank.')
    }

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
}
