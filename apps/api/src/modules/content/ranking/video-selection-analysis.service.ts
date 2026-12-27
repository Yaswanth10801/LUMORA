import { Injectable } from '@nestjs/common'

import {
  AUTHORIZED_CHANNELS,
  DEFAULT_RANKING_WEIGHTS,
  type CompletenessDepth,
  type DifficultyLevel,
  type LearnerContext,
  type RankingWeights,
  type ResourceTypeEnum,
  type UserLearningIntent,
  type VideoAnalysisResult,
  type VideoCandidate,
} from './video-selection-analysis.types'

export interface RankedVideoResponse {
  best: VideoAnalysisResult
  ranked: VideoAnalysisResult[]
  intent: UserLearningIntent
  learnerContext: LearnerContext
}

@Injectable()
export class VideoSelectionAnalysisService {
  /**
   * Evaluates and ranks multiple candidate videos for a given learning intent and learner context.
   */
  rankCandidates(
    candidates: VideoCandidate[],
    intent: UserLearningIntent,
    learner: LearnerContext = {},
    customWeights?: Partial<RankingWeights>,
  ): RankedVideoResponse {
    if (candidates.length === 0) {
      throw new Error('No candidate videos provided for selection analysis.')
    }

    const weights: RankingWeights = {
      ...DEFAULT_RANKING_WEIGHTS,
      ...(customWeights ?? {}),
    }

    const scored = candidates.map((cand) => this.analyzeCandidate(cand, intent, learner, weights))

    // Sort descending by overallScore
    scored.sort((a, b) => b.overallScore - a.overallScore)

    const best = scored[0]
    if (!best) {
      throw new Error('Failed to select the best video candidate.')
    }

    return {
      best,
      ranked: scored,
      intent,
      learnerContext: learner,
    }
  }

  /**
   * Performs in-depth, multi-factor pedagogical analysis on a single video candidate.
   */
  analyzeCandidate(
    cand: VideoCandidate,
    intent: UserLearningIntent,
    learner: LearnerContext,
    weights: RankingWeights = DEFAULT_RANKING_WEIGHTS,
  ): VideoAnalysisResult {
    // 1. Topic Relevance (0-100)
    const relevanceScore = this.evaluateTopicRelevance(cand, intent)

    // 2. Learning Objective Coverage (0-100)
    const { coverageScore, coveredTopics, missingTopics } = this.evaluateObjectiveCoverage(
      cand,
      intent,
    )

    // 3. Learner Level Match (0-100)
    const { levelMatchScore, videoDifficulty } = this.evaluateLearnerLevelMatch(
      cand,
      intent,
      learner,
    )

    // 4. Prerequisite & Curriculum Match (0-100)
    const curriculumMatch = this.evaluateCurriculumMatch(cand, intent, learner, videoDifficulty)

    // 5. Video Content Quality & Educational Structure (0-100)
    const contentQuality = this.evaluateContentQuality(cand, intent)

    // 6. Teaching Quality (0-100)
    const teachingQuality = this.evaluateTeachingQuality(cand)

    // 7. Duration Fit (0-100)
    const durationFit = this.evaluateDurationFit(cand, intent, learner)

    // 8. Language Match (0-100)
    const languageMatch = this.evaluateLanguageMatch(cand, intent, learner)

    // 9. Freshness Score (0-100)
    const freshnessScore = this.evaluateFreshness(cand, intent.mainTopic)

    // 10. Engagement & Channel Signals (0-100)
    const engagementScore = this.evaluateEngagement(cand)

    // 11. Already Watched / Duplicate Check
    const alreadyWatched = this.checkAlreadyWatched(cand, learner)

    // 12. Classify Resource Type & Depth
    const resourceType = this.classifyResourceType(cand)
    const completenessDepth = this.classifyCompleteness(cand, intent, coveredTopics, missingTopics)

    // 13. Compute Overall Weighted Score
    let overallScore =
      relevanceScore * weights.topicRelevance +
      coverageScore * weights.objectiveCoverage +
      levelMatchScore * weights.learnerLevelMatch +
      curriculumMatch * weights.curriculumMatch +
      contentQuality * weights.contentQuality +
      teachingQuality * weights.teachingQuality +
      durationFit * weights.durationFit +
      languageMatch * weights.languageMatch +
      freshnessScore * weights.freshness +
      engagementScore * weights.engagement

    // Penalty for already completed/watched videos unless user is revising
    if (alreadyWatched) {
      overallScore = Math.max(5, overallScore - 60)
    }

    // Clamp score to 0-100 integer
    const finalScore = Math.min(100, Math.max(0, Math.round(overallScore)))

    // 14. Generate Natural Language Explanation
    const reason = this.generateExplanation({
      cand,
      intent,
      learner,
      overallScore: finalScore,
      coveredTopics,
      missingTopics,
      videoDifficulty,
      alreadyWatched,
      resourceType,
    })

    return {
      videoId: cand.id,
      relevanceScore: Math.round(relevanceScore),
      objectiveCoverage: Math.round(coverageScore),
      learnerLevelMatch: Math.round(levelMatchScore),
      curriculumMatch: Math.round(curriculumMatch),
      contentQuality: Math.round(contentQuality),
      teachingQuality: Math.round(teachingQuality),
      durationFit: Math.round(durationFit),
      languageMatch: Math.round(languageMatch),
      freshnessScore: Math.round(freshnessScore),
      engagementScore: Math.round(engagementScore),
      alreadyWatched,
      overallScore: finalScore,
      coveredTopics,
      missingTopics,
      resourceType,
      completenessDepth,
      reason,
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 1: Topic Relevance
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateTopicRelevance(cand: VideoCandidate, intent: UserLearningIntent): number {
    const title = cand.title.toLowerCase()
    const desc = (cand.description ?? '').toLowerCase()
    const transcript = (cand.transcriptText ?? '').toLowerCase()
    const topic = intent.mainTopic.toLowerCase()
    const concept = intent.concept.toLowerCase()

    let score = 0

    // Title relevance (max 40)
    if (title.includes(concept) && title.includes(topic)) {
      score += 40
    } else if (title.includes(concept) || title.includes(topic)) {
      score += 28
    } else {
      // Check partial word stems
      const conceptWords = concept.split(/\s+/).filter((w) => w.length > 2)
      const matchingWords = conceptWords.filter((w) => title.includes(w))
      if (matchingWords.length > 0) {
        score += (matchingWords.length / conceptWords.length) * 20
      }
    }

    // Description relevance (max 25)
    const descHasConcept = desc.includes(concept)
    const descHasTopic = desc.includes(topic)
    if (descHasConcept && descHasTopic) {
      score += 25
    } else if (descHasConcept || descHasTopic) {
      score += 15
    }

    // Transcript analysis for depth vs passing mention (max 35)
    if (transcript.length > 0) {
      const occurrences = (transcript.match(new RegExp(this.escapeRegExp(concept), 'gi')) ?? [])
        .length
      if (occurrences >= 4) {
        score += 35 // Core focus across tutorial
      } else if (occurrences >= 2) {
        score += 25
      } else if (occurrences === 1) {
        score += 10 // Passing mention penalized
      } else {
        score += 5
      }
    } else {
      // Fallback: estimate based on title + description
      score += 20
    }

    return Math.min(100, Math.max(0, score))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 2: Learning Objective Coverage
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateObjectiveCoverage(
    cand: VideoCandidate,
    intent: UserLearningIntent,
  ): { coverageScore: number; coveredTopics: string[]; missingTopics: string[] } {
    const requiredTopics =
      intent.subtopics.length > 0
        ? intent.subtopics
        : [intent.concept, `${intent.mainTopic} basics`]

    const corpus =
      `${cand.title} ${cand.description ?? ''} ${cand.transcriptText ?? ''}`.toLowerCase()

    const coveredTopics: string[] = []
    const missingTopics: string[] = []

    for (const req of requiredTopics) {
      const cleanReq = req.trim().toLowerCase()
      if (!cleanReq) continue

      const hasExact = corpus.includes(cleanReq)
      // Check semantic / word-level match for multi-word subtopics
      const words = cleanReq.split(/\s+/).filter((w) => w.length > 2)
      const wordsFound = words.filter((w) => corpus.includes(w)).length
      const hasSemanticMatch = words.length > 0 && wordsFound / words.length >= 0.75

      if (hasExact || hasSemanticMatch) {
        coveredTopics.push(req)
      } else {
        missingTopics.push(req)
      }
    }

    const coveragePct =
      requiredTopics.length > 0 ? (coveredTopics.length / requiredTopics.length) * 100 : 80

    return {
      coverageScore: Math.min(100, Math.max(0, coveragePct)),
      coveredTopics,
      missingTopics,
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 3: Learner Level Match
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateLearnerLevelMatch(
    cand: VideoCandidate,
    intent: UserLearningIntent,
    learner: LearnerContext,
  ): { levelMatchScore: number; videoDifficulty: DifficultyLevel } {
    const targetLevel: DifficultyLevel =
      learner.userLevel ?? intent.requestedDifficulty ?? 'INTERMEDIATE'

    const videoDifficulty = this.inferVideoDifficulty(cand)

    let levelMatchScore = 100
    if (targetLevel === videoDifficulty) {
      levelMatchScore = 100
    } else if (
      (targetLevel === 'BEGINNER' && videoDifficulty === 'INTERMEDIATE') ||
      (targetLevel === 'INTERMEDIATE' &&
        (videoDifficulty === 'BEGINNER' || videoDifficulty === 'ADVANCED')) ||
      (targetLevel === 'ADVANCED' && videoDifficulty === 'INTERMEDIATE')
    ) {
      levelMatchScore = 65 // 1 level gap
    } else {
      levelMatchScore = 25 // 2 levels gap (e.g. Beginner learner + Advanced tutorial)
    }

    return { levelMatchScore, videoDifficulty }
  }

  private inferVideoDifficulty(cand: VideoCandidate): DifficultyLevel {
    const text = `${cand.title} ${cand.description ?? ''}`.toLowerCase()

    if (
      text.includes('advanced') ||
      text.includes('internals') ||
      text.includes('under the hood') ||
      text.includes('deep dive') ||
      text.includes('optimization') ||
      text.includes('expert')
    ) {
      return 'ADVANCED'
    }

    if (
      text.includes('beginner') ||
      text.includes('basics') ||
      text.includes('introduction') ||
      text.includes('intro') ||
      text.includes('getting started') ||
      text.includes('for dummies') ||
      text.includes('101')
    ) {
      return 'BEGINNER'
    }

    return 'INTERMEDIATE'
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 4: Prerequisite & Curriculum Match
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateCurriculumMatch(
    cand: VideoCandidate,
    _intent: UserLearningIntent,
    learner: LearnerContext,
    videoDifficulty: DifficultyLevel,
  ): number {
    let score = 85

    // If candidate aligns with current skill stage
    const currentSkill = (learner.currentSkillName ?? learner.currentSkillSlug ?? '').toLowerCase()
    const titleLower = cand.title.toLowerCase()

    if (currentSkill && titleLower.includes(currentSkill)) {
      score += 15
    }

    // Check prerequisites: if learner is beginner and video assumes advanced prerequisites
    if (learner.userLevel === 'BEGINNER' && videoDifficulty === 'ADVANCED') {
      score -= 40
    }

    // Check missing prerequisites
    if (learner.missingPrerequisiteSlugs && learner.missingPrerequisiteSlugs.length > 0) {
      const corpus = `${cand.title} ${cand.description ?? ''}`.toLowerCase()
      for (const missing of learner.missingPrerequisiteSlugs) {
        if (corpus.includes(missing.replace(/-/g, ' '))) {
          // Video teaches or requires a missing prerequisite
          score -= 15
        }
      }
    }

    return Math.min(100, Math.max(10, score))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 5: Video Content Quality & Educational Structure
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateContentQuality(cand: VideoCandidate, _intent: UserLearningIntent): number {
    let score = 50
    const corpus =
      `${cand.title} ${cand.description ?? ''} ${cand.transcriptText ?? ''}`.toLowerCase()

    // 1. Structure signals (introduction, summary, chapters)
    if (corpus.includes('introduction') || corpus.includes('overview')) score += 10
    if (corpus.includes('summary') || corpus.includes('recap') || corpus.includes('takeaway'))
      score += 10
    if (
      corpus.includes('best practice') ||
      corpus.includes('common mistake') ||
      corpus.includes('tip')
    )
      score += 10

    // 2. Practical code and demonstration signals for programming topics
    const codeKeywords = [
      'def ',
      'function ',
      'class ',
      'import ',
      'const ',
      'let ',
      'example',
      'code',
      'syntax',
      'demonstration',
      'walkthrough',
      'return',
      'parameter',
    ]
    let codeHits = 0
    for (const kw of codeKeywords) {
      if (corpus.includes(kw)) codeHits += 1
    }
    score += Math.min(20, codeHits * 3)

    return Math.min(100, Math.max(20, score))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 6: Teaching Quality & Structure
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateTeachingQuality(cand: VideoCandidate): number {
    let score = 60

    // Channel reputation boost
    const channel = (cand.channelName ?? '').toLowerCase()
    const isVetted = AUTHORIZED_CHANNELS.some((c) => channel.includes(c))
    if (isVetted) {
      score += 25
    }

    // High quality description with timestamps / chapters
    const desc = cand.description ?? ''
    const hasTimestamps = /\d{1,2}:\d{2}/.test(desc)
    if (hasTimestamps) {
      score += 15
    }

    return Math.min(100, Math.max(30, score))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 7: Duration Fit
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateDurationFit(
    cand: VideoCandidate,
    intent: UserLearningIntent,
    learner: LearnerContext,
  ): number {
    const durationMinutes = cand.durationSeconds / 60
    const targetMin = learner.availableMinutes ?? intent.durationConstraintMinutes?.target ?? 20

    // Gaussian-like ratio: ratio = min(d, target) / max(d, target)
    if (durationMinutes <= 0) return 50

    // Penalize extreme extremes: < 3 minutes for comprehensive topics
    if (durationMinutes < 3 && targetMin > 10) return 30
    if (durationMinutes > 180 && targetMin <= 30) return 35

    const ratio = Math.min(durationMinutes, targetMin) / Math.max(durationMinutes, targetMin)
    return Math.min(100, Math.max(20, Math.round(ratio * 100)))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 8: Language Match
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateLanguageMatch(
    cand: VideoCandidate,
    intent: UserLearningIntent,
    learner: LearnerContext,
  ): number {
    const preferred = (learner.preferredLanguage ?? intent.requestedLanguage ?? 'en').toLowerCase()
    const videoLang = (cand.language ?? 'en').toLowerCase()

    if (preferred === videoLang) return 100
    if (preferred === 'en' && !cand.language) return 95 // Default assumption for English
    if (preferred !== 'en' && videoLang === preferred) return 100

    // Check if title / description contains the language indication
    const text = `${cand.title} ${cand.description ?? ''}`.toLowerCase()
    if (preferred === 'te' && text.includes('telugu')) return 100
    if (preferred === 'hi' && text.includes('hindi')) return 100

    // Language mismatch without confirmed subtitles
    return 30
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 9: Freshness & Domain Volatility
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateFreshness(cand: VideoCandidate, domainTopic?: string): number {
    if (!cand.publishedAt) return 70

    const ageYears =
      (Date.now() - new Date(cand.publishedAt).getTime()) / (365.25 * 24 * 60 * 60 * 1000)

    // Domain half-life: fast-moving vs stable
    const lowerTopic = (domainTopic ?? '').toLowerCase()
    let halfLife = 5.0
    if (
      lowerTopic.includes('react') ||
      lowerTopic.includes('frontend') ||
      lowerTopic.includes('next.js') ||
      lowerTopic.includes('ai') ||
      lowerTopic.includes('llm') ||
      lowerTopic.includes('langchain')
    ) {
      halfLife = 1.5 // Rapidly shifting
    } else if (
      lowerTopic.includes('sql') ||
      lowerTopic.includes('database') ||
      lowerTopic.includes('algorithm') ||
      lowerTopic.includes('c++') ||
      lowerTopic.includes('math')
    ) {
      halfLife = 10.0 // Long foundational longevity
    }

    const decay = Math.pow(0.5, ageYears / halfLife)
    return Math.min(100, Math.max(15, Math.round(decay * 100)))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 10: Engagement Signals (Secondary)
  // ──────────────────────────────────────────────────────────────────────────
  private evaluateEngagement(cand: VideoCandidate): number {
    const views = Math.max(cand.viewCount, 1)
    const likes = Math.max(cand.likeCount, 0)

    // 1. Log view count (0-50)
    const viewScore = Math.min(Math.log10(views) / 7, 1.0) * 50

    // 2. Like-to-view ratio (0-50, benchmarked at 5%)
    const likeRatio = likes / views
    const likeScore = Math.min(likeRatio / 0.06, 1.0) * 50

    return Math.min(100, Math.max(20, Math.round(viewScore + likeScore)))
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 11: Already Watched Check
  // ──────────────────────────────────────────────────────────────────────────
  private checkAlreadyWatched(cand: VideoCandidate, learner: LearnerContext): boolean {
    if (!learner.watchedVideoIds || learner.watchedVideoIds.length === 0) {
      return false
    }
    return learner.watchedVideoIds.includes(cand.id)
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Resource Classification Helpers
  // ──────────────────────────────────────────────────────────────────────────
  private classifyResourceType(cand: VideoCandidate): ResourceTypeEnum {
    const text = `${cand.title} ${cand.description ?? ''}`.toLowerCase()
    if (text.includes('crash course') || text.includes('full course')) return 'CRASH_COURSE'
    if (text.includes('project') || text.includes('build a') || text.includes('clone'))
      return 'PROJECT'
    if (text.includes('deep dive') || text.includes('under the hood') || text.includes('internals'))
      return 'DEEP_DIVE'
    if (text.includes('lecture') || text.includes('university') || text.includes('mit '))
      return 'LECTURE'
    if (text.includes('demo') || text.includes('demonstration')) return 'PRACTICAL_DEMO'
    if (
      text.includes('what is') ||
      text.includes('explained simply') ||
      text.includes('mental model')
    )
      return 'CONCEPT_EXPLANATION'
    return 'TUTORIAL'
  }

  private classifyCompleteness(
    cand: VideoCandidate,
    intent: UserLearningIntent,
    coveredTopics: string[],
    missingTopics: string[],
  ): CompletenessDepth {
    const durationMin = cand.durationSeconds / 60
    if (durationMin < 4 && missingTopics.length > 1) return 'TOO_SHALLOW'
    if (durationMin > 90 && intent.subtopics.length <= 2) return 'TOO_BROAD'
    if (missingTopics.length === 0 && coveredTopics.length >= 3) return 'HIGHLY_FOCUSED'
    return 'APPROPRIATE'
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Factor 14: Explainability Rationale Generator
  // ──────────────────────────────────────────────────────────────────────────
  private generateExplanation(input: {
    cand: VideoCandidate
    intent: UserLearningIntent
    learner: LearnerContext
    overallScore: number
    coveredTopics: string[]
    missingTopics: string[]
    videoDifficulty: DifficultyLevel
    alreadyWatched: boolean
    resourceType: ResourceTypeEnum
  }): string {
    const {
      cand,
      intent,
      learner,
      coveredTopics,
      missingTopics,
      videoDifficulty,
      alreadyWatched,
      resourceType,
    } = input

    if (alreadyWatched) {
      return `Previously completed tutorial for ${intent.concept}. Ranked lower to prioritize fresh material.`
    }

    const parts: string[] = []

    // 1. Level match justification
    const userLvl = learner.userLevel ?? intent.requestedDifficulty ?? 'INTERMEDIATE'
    if (userLvl === videoDifficulty) {
      parts.push(
        `Recommended because this video matches your current ${intent.mainTopic} level (${userLvl.toLowerCase()})`,
      )
    } else {
      parts.push(
        `Selected as a suitable ${videoDifficulty.toLowerCase()}-level ${resourceType.toLowerCase().replace(/_/g, ' ')} for ${intent.concept}`,
      )
    }

    // 2. Coverage statement
    const totalCount = coveredTopics.length + missingTopics.length
    if (totalCount > 0) {
      parts.push(
        `covers ${String(coveredTopics.length)} of ${String(totalCount)} requested concepts (${coveredTopics.slice(0, 3).join(', ')})`,
      )
    }

    // 3. Curriculum position
    if (learner.currentSkillName) {
      parts.push(`aligning with the ${learner.currentSkillName} module in your learning path`)
    }

    let explanation = `${parts.join(', ')}.`

    // 4. Missing concepts notice (if any)
    if (missingTopics.length > 0) {
      explanation += ` Note: Does not appear to cover: ${missingTopics.join(', ')}.`
    }

    // 5. High authority signal
    const isVetted = AUTHORIZED_CHANNELS.some((c) =>
      (cand.channelName ?? '').toLowerCase().includes(c),
    )
    if (isVetted && cand.channelName) {
      explanation += ` (Instruction by vetted engineering creator ${cand.channelName}).`
    }

    return explanation
  }

  private escapeRegExp(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
}
