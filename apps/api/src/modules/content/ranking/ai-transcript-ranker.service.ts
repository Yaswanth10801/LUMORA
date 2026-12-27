import { Injectable, Logger, Optional } from '@nestjs/common'

import { ProviderCallService } from '../../ai/providers/provider-call.service'
import { TranscriptCompressorService } from '../transcript/transcript-compressor.service'

import type { VideoCandidate } from './video-selection-analysis.types'

export interface CandidateWithTranscriptText extends VideoCandidate {
  rawTranscript?: string | undefined
  compressedTranscript?: string | undefined
}

export interface LearnerTranscriptProfile {
  userId?: string | undefined
  userLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | undefined
  currentSkillName: string
  currentSkillSlug?: string | undefined
  learningObjectives?: string[] | undefined
  domain?: string | undefined
  weakAreas?: string[] | undefined
  prerequisiteSkills?: string[] | undefined
}

export interface CandidateAiRanking {
  videoId: string
  score: number // 0-100
  pedagogicalFit: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR'
  notes: string
}

export interface AiTranscriptRankResult {
  winnerId: string
  confidenceScore: number // 0.0 - 1.0
  pedagogicalReason: string
  rankings: CandidateAiRanking[]
  usedAiLlm: boolean
}

interface ParsedLlmRanking {
  winnerId?: string
  confidenceScore?: number | string
  pedagogicalReason?: string
  rankings?: CandidateAiRanking[]
}

@Injectable()
export class AiTranscriptRankerService {
  private readonly logger = new Logger(AiTranscriptRankerService.name)

  constructor(
    private readonly compressor: TranscriptCompressorService,
    @Optional() private readonly providerCalls?: ProviderCallService,
  ) {}

  /**
   * Ranks candidate videos using AI LLM evaluation over their compressed transcripts
   * matched to the learner's knowledge profile.
   */
  async rankWithCompressedTranscripts(
    candidates: CandidateWithTranscriptText[],
    learner: LearnerTranscriptProfile,
  ): Promise<AiTranscriptRankResult> {
    if (candidates.length === 0) {
      throw new Error('No candidate videos provided for transcript ranking.')
    }

    if (candidates.length === 1) {
      const single = candidates[0]
      if (!single) {
        throw new Error('No candidate videos provided for transcript ranking.')
      }
      return {
        winnerId: single.id,
        confidenceScore: 0.9,
        pedagogicalReason: `Primary verified tutorial directly covering ${learner.currentSkillName}.`,
        rankings: [
          {
            videoId: single.id,
            score: 90,
            pedagogicalFit: 'EXCELLENT',
            notes: 'Sole matching candidate',
          },
        ],
        usedAiLlm: false,
      }
    }

    // 1. Ensure all candidates have compressed transcripts
    const preparedCandidates = candidates.map((c) => {
      let compressed = c.compressedTranscript
      if (!compressed) {
        const textToCompress =
          c.rawTranscript && c.rawTranscript.length > 0
            ? c.rawTranscript
            : c.transcriptText && c.transcriptText.length > 0
              ? c.transcriptText
              : `${c.title}. ${c.description ?? ''}`
        const result = this.compressor.compress(textToCompress, { maxWords: 800 })
        compressed = result.compressedText
      }
      return {
        ...c,
        compressedTranscript: compressed,
      }
    })

    // 2. Attempt LLM-based evaluation if provider calls are available
    if (this.providerCalls) {
      try {
        const aiResult = await this.callLlmRanking(preparedCandidates, learner)
        if (aiResult) {
          return aiResult
        }
      } catch (err) {
        this.logger.warn(
          `AI LLM ranking call threw: ${err instanceof Error ? err.message : String(err)}. Falling back to deterministic pedagogical evaluation.`,
        )
      }
    }

    // 3. Fallback: Fast deterministic transcript keyword & level analyzer
    return this.fallbackDeterministicRanking(preparedCandidates, learner)
  }

  private async callLlmRanking(
    candidates: (CandidateWithTranscriptText & { compressedTranscript: string })[],
    learner: LearnerTranscriptProfile,
  ): Promise<AiTranscriptRankResult | null> {
    if (!this.providerCalls) return null

    const level = learner.userLevel ?? 'INTERMEDIATE'
    const objectives =
      (learner.learningObjectives ?? []).join('; ') || `Master ${learner.currentSkillName}`
    const prereqs = (learner.prerequisiteSkills ?? []).join(', ') || 'Standard foundational basics'

    const candidatesPayload = candidates
      .map((c, idx) => {
        return `[Candidate ${String(idx + 1)}]
ID: ${c.id}
Title: "${c.title}"
Channel: ${c.channelName ?? 'Unknown'}
Duration: ${String(Math.round(c.durationSeconds / 60))} minutes
Compressed Spoken Transcript:
${c.compressedTranscript || '(No transcript - title and description only)'}
---`
      })
      .join('\n\n')

    const prompt = `You are Lumora's AI Pedagogical Evaluator.
Your goal is to select the SINGLE BEST YouTube tutorial for this specific learner by analyzing the spoken transcripts.

LEARNER KNOWLEDGE PROFILE:
- Target Skill: ${learner.currentSkillName}
- Learner Proficiency Level: ${level}
- Prerequisites: ${prereqs}
- Learning Objectives: ${objectives}

CANDIDATES:
${candidatesPayload}

EVALUATION CRITERIA:
1. Concept Relevance: Does the instructor actually explain and demonstrate "${learner.currentSkillName}"?
2. Level Appropriateness: Is the pacing and depth suitable for a ${level} learner? (Avoid overly beginner clickbait if intermediate/advanced; avoid assuming obscure unstated prerequisites if beginner).
3. Demonstration Depth: Does the speaker show real code/practical workflow rather than superficial hype?

Return STRICT JSON ONLY matching this format:
{
  "winnerId": "<the exact ID of the best candidate>",
  "confidenceScore": <float between 0.50 and 0.99>,
  "pedagogicalReason": "<One concise, encouraging sentence explaining to the user why this video was chosen for their knowledge level>",
  "rankings": [
    {
      "videoId": "<id>",
      "score": <integer 0-100>,
      "pedagogicalFit": "<EXCELLENT|GOOD|FAIR|POOR>",
      "notes": "<Brief assessment>"
    }
  ]
}`

    const controller = new AbortController()
    const timer = setTimeout(() => {
      controller.abort()
    }, 7000) // 7s strict timeout

    try {
      const callRes = await this.providerCalls.call((provider) =>
        provider.chat(
          {
            messages: [
              {
                role: 'system',
                content:
                  'You are an expert curriculum designer and pedagogical evaluator. Always reply with valid JSON only.',
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            params: {
              temperature: 0.1,
              maxTokens: 500,
            },
          },
          controller.signal,
        ),
      )

      clearTimeout(timer)

      const content = callRes.value.content
      const parsed = this.cleanAndParseJson(content)
      if (parsed?.winnerId) {
        // Validate winnerId belongs to one of the candidates
        const validWinner = candidates.find((c) => c.id === parsed.winnerId)
        if (validWinner) {
          return {
            winnerId: validWinner.id,
            confidenceScore: Math.min(1.0, Math.max(0.5, Number(parsed.confidenceScore) || 0.88)),
            pedagogicalReason:
              parsed.pedagogicalReason && parsed.pedagogicalReason.length > 0
                ? parsed.pedagogicalReason
                : `Selected because this tutorial directly demonstrates ${learner.currentSkillName} tailored for ${level} learners.`,
            rankings: Array.isArray(parsed.rankings) ? parsed.rankings : [],
            usedAiLlm: true,
          }
        }
      }
    } catch (err) {
      clearTimeout(timer)
      this.logger.warn(`AI Transcript Ranker call failed or timed out: ${String(err)}`)
    }

    return null
  }

  private fallbackDeterministicRanking(
    candidates: (CandidateWithTranscriptText & { compressedTranscript: string })[],
    learner: LearnerTranscriptProfile,
  ): AiTranscriptRankResult {
    const level = learner.userLevel ?? 'INTERMEDIATE'
    const targetSkill = learner.currentSkillName.toLowerCase()

    const scored = candidates.map((cand) => {
      const transcript = (
        cand.compressedTranscript && cand.compressedTranscript.length > 0
          ? cand.compressedTranscript
          : (cand.rawTranscript ?? '')
      ).toLowerCase()
      const title = cand.title.toLowerCase()

      let score = 50

      // Title match
      if (title.includes(targetSkill)) score += 25

      // Transcript keyword occurrences
      const occurrences = (transcript.match(new RegExp(this.escapeRegExp(targetSkill), 'gi')) ?? [])
        .length
      if (occurrences >= 4) score += 25
      else if (occurrences >= 2) score += 15
      else if (occurrences >= 1) score += 8

      // Duration match (target ~15-25 min)
      const durationMin = cand.durationSeconds / 60
      if (durationMin >= 10 && durationMin <= 40) score += 10

      // High authority channels
      const channel = (cand.channelName ?? '').toLowerCase()
      if (
        channel.includes('freecodecamp') ||
        channel.includes('traversy') ||
        channel.includes('fireship') ||
        channel.includes('philipp') ||
        channel.includes('android') ||
        channel.includes('ibm') ||
        channel.includes('google')
      ) {
        score += 15
      }

      const finalScore = Math.min(100, Math.max(10, score))
      const fit: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' =
        finalScore >= 80
          ? 'EXCELLENT'
          : finalScore >= 65
            ? 'GOOD'
            : finalScore >= 50
              ? 'FAIR'
              : 'POOR'

      return {
        videoId: cand.id,
        score: finalScore,
        pedagogicalFit: fit,
        notes: `Deterministic score: ${String(finalScore)}/100 based on transcript depth and topic match`,
      }
    })

    scored.sort((a, b) => b.score - a.score)
    const winner = scored[0]
    if (!winner) {
      throw new Error('No candidate videos provided for transcript ranking.')
    }

    return {
      winnerId: winner.videoId,
      confidenceScore: Number((winner.score / 100).toFixed(2)),
      pedagogicalReason: `Selected because this tutorial features direct transcript coverage and hands-on implementation of ${learner.currentSkillName} for ${level} level.`,
      rankings: scored,
      usedAiLlm: false,
    }
  }

  private cleanAndParseJson(text: string): ParsedLlmRanking | null {
    try {
      // Direct parse
      return JSON.parse(text) as ParsedLlmRanking
    } catch {
      // Strip markdown code fences ```json ... ```
      const match = /```(?:json)?\s*([\s\S]*?)\s*```/.exec(text)
      if (match?.[1]) {
        try {
          return JSON.parse(match[1]) as ParsedLlmRanking
        } catch {
          // Fall through
        }
      }
      // Regex search for first { and last }
      const firstBrace = text.indexOf('{')
      const lastBrace = text.lastIndexOf('}')
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        try {
          return JSON.parse(text.slice(firstBrace, lastBrace + 1)) as ParsedLlmRanking
        } catch {
          return null
        }
      }
      return null
    }
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
}
