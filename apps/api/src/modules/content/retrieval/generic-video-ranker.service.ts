import { Injectable } from '@nestjs/common'

import {
  DEFAULT_RETRIEVAL_WEIGHTS,
  type CurriculumRole,
  type GenericRetrievalWeights,
  type RetrievalSpecification,
  type ScoredVideoRecommendation,
  type TranscriptAnalysisResult,
  type VideoScoringBreakdown,
} from './retrieval-specification.types'
import { TranscriptAnalyzerService } from './transcript-analyzer.service'

import type { EnrichedCandidate } from '../retrieval/generic-video-retrieval.service'
import type { YouTubeVideoMetadata } from '../youtube/youtube.service'

/**
 * @deprecated Use EnrichedCandidate from generic-video-retrieval.service instead.
 * Kept for backward-compatibility in tests that haven't migrated.
 */
export interface CandidateWithTranscript {
  video: YouTubeVideoMetadata
  transcriptText?: string
}

@Injectable()
export class GenericVideoRankerService {
  constructor(private readonly transcriptAnalyzer: TranscriptAnalyzerService) {}

  /**
   * Evaluates, ranks, and applies diversity filtering to a pool of candidate videos.
   *
   * EVERYTHING IS DRIVEN BY DATA:
   * Learner knowledge, weak areas, curriculum position, and transcript analysis
   * determine the final ordering without hardcoded domain logic.
   *
   * @param candidates  Must be EnrichedCandidate[] (from the retrieval pipeline).
   *                    CandidateWithTranscript[] is accepted for backward-compatible tests
   *                    but will set transcriptAvailable=false when the flag is absent.
   */
  rankCandidates(
    candidates: (EnrichedCandidate | { video: YouTubeVideoMetadata; transcriptText?: string })[],
    spec: RetrievalSpecification,
    weights: GenericRetrievalWeights = DEFAULT_RETRIEVAL_WEIGHTS,
    maxReturn = 5,
  ): ScoredVideoRecommendation[] {
    if (candidates.length === 0) return []

    // 0. Pre-filter for availability and duplicate detection
    const seenTitles = new Set<string>()
    const filteredCandidates = candidates.filter((item) => {
      const v = item.video
      if (v.durationSeconds <= 0 || !v.embeddable) return false
      const lower = v.title.toLowerCase()
      if (lower.includes('unavailable') || lower.includes('private video')) return false

      const normalizedTitle = lower.replace(/[^a-z0-9]/g, '')
      if (seenTitles.has(normalizedTitle)) return false
      seenTitles.add(normalizedTitle)
      return true
    })

    if (filteredCandidates.length === 0) return []

    // 1. Score every candidate along the 10 pedagogical dimensions
    const scoredList: ScoredVideoRecommendation[] = filteredCandidates.map((item) => {
      // Determine whether we have a REAL transcript (never use description as substitute)
      const hasRealTranscript =
        'transcriptAvailable' in item
          ? item.transcriptAvailable && item.transcriptText.trim().length > 0
          : false // Legacy CandidateWithTranscript: treat as no real transcript

      const realTranscriptText = hasRealTranscript ? (item.transcriptText ?? '') : ''

      const transcriptAnalysis = this.transcriptAnalyzer.analyzeTranscript(
        realTranscriptText,
        spec,
        item.video.title,
        item.video.description,
      )

      const subscores = this.computeSubscores(
        item.video,
        transcriptAnalysis,
        spec,
        hasRealTranscript,
      )
      const overallScore = this.computeOverallScore(subscores, weights)
      const curriculumRole = this.determineCurriculumRole(subscores, transcriptAnalysis, spec)
      const reason = this.formulateReason(item.video, subscores, transcriptAnalysis, spec)
      const confidence = Math.round((overallScore / 100) * 100) / 100

      return {
        video: item.video,
        overallScore,
        subscores,
        transcriptAnalysis,
        curriculumRole,
        reason,
        confidence,
      }
    })

    // 2. Sort descending by overall weighted score
    scoredList.sort((a, b) => b.overallScore - a.overallScore)

    // 3. Apply Diversity Filter (Section 14)
    return this.applyDiversityFilter(scoredList, maxReturn)
  }

  /**
   * Computes the 10 distinct subscores for a video candidate.
   *
   * @param transcriptReallyAvailable  When false, transcript-dependent score
   *        (transcriptCoverage) is forced to 0 to prevent synthetic evidence inflation.
   */
  private computeSubscores(
    video: YouTubeVideoMetadata,
    analysis: TranscriptAnalysisResult,
    spec: RetrievalSpecification,
    transcriptReallyAvailable = false,
  ): VideoScoringBreakdown {
    const titleLower = video.title.toLowerCase()
    const descLower = video.description.toLowerCase()
    const skillNameLower = spec.currentSkill.name.toLowerCase()
    const subjectLower = spec.subject.toLowerCase()

    // 1. Topic Relevance (0-100): Direct topic match in title & description
    let topicRelevance = 10
    const hasSkillInTitle = titleLower.includes(skillNameLower)
    const hasSkillInDesc = descLower.includes(skillNameLower)
    const hasSubjectInTitle = titleLower.includes(subjectLower)
    const hasSubjectInDesc = descLower.includes(subjectLower)

    if (hasSkillInTitle) topicRelevance += 45
    else if (this.hasPartialMatch(titleLower, skillNameLower)) topicRelevance += 25

    if (hasSkillInDesc) topicRelevance += 20
    if (hasSubjectInTitle) topicRelevance += 25
    topicRelevance = Math.min(100, topicRelevance)

    // Complete mismatch penalty for irrelevant domain noise
    if (
      !hasSkillInTitle &&
      !hasSkillInDesc &&
      !hasSubjectInTitle &&
      !hasSubjectInDesc &&
      !this.hasPartialMatch(titleLower, skillNameLower)
    ) {
      topicRelevance = 5
    }

    // 2. Goal Alignment (0-100): Overlap with overarching user goal
    const goalTokens = this.tokenize(spec.goal)
    const matchingGoalTokens = goalTokens.filter(
      (t) => titleLower.includes(t) || descLower.includes(t),
    )
    let goalAlignment =
      goalTokens.length > 0 ? Math.round((matchingGoalTokens.length / goalTokens.length) * 100) : 0

    // 3. Skill Alignment (0-100): Specificity to current skill vs vague general overview
    let skillAlignment = 10
    if (titleLower.includes(skillNameLower) && titleLower.includes(subjectLower)) {
      skillAlignment = 95
    } else if (titleLower.includes(skillNameLower)) {
      skillAlignment = 85
    } else if (analysis.conceptsCovered.includes(skillNameLower)) {
      skillAlignment = 75
    } else if (this.hasPartialMatch(titleLower, skillNameLower)) {
      skillAlignment = 50
    }

    if (
      !hasSkillInTitle &&
      !hasSkillInDesc &&
      !hasSubjectInTitle &&
      !hasSubjectInDesc &&
      !this.hasPartialMatch(titleLower, skillNameLower)
    ) {
      skillAlignment = 5
    }

    // Language conflict penalty (e.g. C video for Python goal)
    const targetLang = this.detectTargetLanguage(spec)
    if (targetLang && this.isConflictingLanguage(targetLang, titleLower)) {
      topicRelevance = Math.max(5, topicRelevance - 40)
      skillAlignment = Math.max(5, skillAlignment - 40)
      goalAlignment = Math.max(5, goalAlignment - 40)
    }

    // 4. Difficulty Fit (0-100): Multi-factor alignment with learner proficiency & target difficulty
    let difficultyFit = 70
    if (analysis.estimatedDifficulty === spec.learnerLevel) {
      difficultyFit = 100
    } else if (
      (spec.learnerLevel === 'BEGINNER' && analysis.estimatedDifficulty === 'INTERMEDIATE') ||
      (spec.learnerLevel === 'INTERMEDIATE' && analysis.estimatedDifficulty === 'ADVANCED') ||
      (spec.learnerLevel === 'INTERMEDIATE' && analysis.estimatedDifficulty === 'BEGINNER')
    ) {
      difficultyFit = 80
    } else if (spec.learnerLevel === 'BEGINNER' && analysis.estimatedDifficulty === 'ADVANCED') {
      difficultyFit = 30 // Severe penalty for beginner overwhelmed by advanced content
    } else if (spec.learnerLevel === 'ADVANCED' && analysis.estimatedDifficulty === 'BEGINNER') {
      difficultyFit = 30 // Penalty for advanced learner given trivial beginner intro
    }

    // 5. Curriculum Fit (0-100): Module pacing & progression
    let curriculumFit = 80
    const moduleRatio =
      spec.curriculumContext.moduleIndex / Math.max(1, spec.curriculumContext.totalModules)
    if (moduleRatio <= 0.3) {
      // Early curriculum favors foundational pacing
      if (
        analysis.estimatedDifficulty === 'BEGINNER' ||
        titleLower.includes('intro') ||
        titleLower.includes('foundation')
      ) {
        curriculumFit = 100
      }
    } else if (moduleRatio >= 0.7) {
      // Late curriculum favors deep-dive / mastery
      if (
        analysis.estimatedDifficulty === 'ADVANCED' ||
        titleLower.includes('deep') ||
        titleLower.includes('advanced')
      ) {
        curriculumFit = 100
      }
    }

    // 6. Prerequisite Fit (0-100): Targeted evaluation of learner gaps and prior knowledge
    let prerequisiteFit = 80
    if (spec.weakSkills.length > 0) {
      // Verify whether the video actually reinforces or explains the weak skills
      const coversWeak = spec.weakSkills.some((ws) => {
        const wsLower = ws.toLowerCase()
        return (
          titleLower.includes(wsLower) ||
          descLower.includes(wsLower) ||
          (transcriptReallyAvailable &&
            analysis.conceptsCovered.some((c) => wsLower.includes(c) || c.includes(wsLower)))
        )
      })
      if (coversWeak) {
        prerequisiteFit = 95
      } else if (spec.learnerLevel === 'BEGINNER' && analysis.estimatedDifficulty === 'BEGINNER') {
        prerequisiteFit = 85
      } else {
        prerequisiteFit = 55
      }
    }

    // 7. Transcript Coverage (0-100): From educational transcript analysis
    // CRITICAL: If transcriptReallyAvailable is false, set to 0.
    // DO NOT award transcript coverage credit from title/description text.
    const transcriptCoverage = transcriptReallyAvailable
      ? Math.round(analysis.learningObjectiveCoverage * 100)
      : 0

    // 8. Learner Fit (0-100): Learner-aware score reflecting personalized background
    let learnerFit = 75
    if (spec.learnerLevel === 'BEGINNER') {
      if (
        analysis.estimatedDifficulty === 'BEGINNER' ||
        titleLower.includes('beginner') ||
        titleLower.includes('basic') ||
        titleLower.includes('from zero')
      ) {
        learnerFit += 15
      } else if (analysis.estimatedDifficulty === 'ADVANCED' || titleLower.includes('advanced')) {
        learnerFit -= 20
      }
    } else if (spec.learnerLevel === 'ADVANCED') {
      if (
        analysis.estimatedDifficulty === 'ADVANCED' ||
        titleLower.includes('advanced') ||
        titleLower.includes('nuance') ||
        titleLower.includes('expert') ||
        titleLower.includes('deep dive')
      ) {
        learnerFit += 15
      } else if (analysis.estimatedDifficulty === 'BEGINNER' || titleLower.includes('beginner')) {
        learnerFit -= 20
      }
    }

    if (spec.contentPreferences.practicalEmphasis && analysis.practicalCoverage >= 0.5) {
      learnerFit += 10
    }
    if (spec.contentPreferences.conceptualDepth && analysis.conceptualCoverage >= 0.5) {
      learnerFit += 10
    }
    learnerFit = Math.min(100, Math.max(10, learnerFit))

    // 9. Content Quality (0-100): Duration match, view ratio, structure
    let contentQuality = 75
    const durationMinutes = video.durationSeconds / 60
    const targetMin = spec.durationPreferenceMinutes.target ?? 20
    const durationDiff = Math.abs(durationMinutes - targetMin)
    if (durationDiff <= 5) contentQuality += 20
    else if (durationDiff <= 15) contentQuality += 10
    else contentQuality -= 10

    if (video.viewCount > 10000) contentQuality += 5
    contentQuality = Math.min(100, Math.max(20, contentQuality))

    // 10. Preference Fit (0-100)
    let preferenceFit = 75
    const isPracticalRequest =
      spec.contentType === 'PRACTICAL_DEMO' ||
      spec.contentType === 'EXERCISE_WALKTHROUGH' ||
      spec.contentPreferences.practicalEmphasis

    const isConceptualRequest =
      spec.contentType === 'CONCEPTUAL' ||
      spec.contentType === 'COMPREHENSIVE_TUTORIAL' ||
      spec.contentPreferences.conceptualDepth

    const hasPracticalClues =
      analysis.practicalCoverage > 0.4 ||
      titleLower.includes('practical') ||
      titleLower.includes('demonstration') ||
      titleLower.includes('step by step') ||
      titleLower.includes('build')

    const hasConceptualClues =
      analysis.conceptualCoverage > 0.4 ||
      titleLower.includes('concept') ||
      titleLower.includes('theory') ||
      titleLower.includes('fundamentals') ||
      titleLower.includes('principles')

    if (isPracticalRequest) {
      if (hasPracticalClues) {
        preferenceFit = 95
        topicRelevance = Math.min(100, topicRelevance + 15)
      } else {
        preferenceFit = 45
      }
    } else if (isConceptualRequest) {
      if (hasConceptualClues) {
        preferenceFit = 95
        topicRelevance = Math.min(100, topicRelevance + 15)
      } else {
        preferenceFit = 45
      }
    }

    return {
      topicRelevance,
      goalAlignment,
      skillAlignment,
      difficultyFit,
      curriculumFit,
      prerequisiteFit,
      transcriptCoverage,
      learnerFit,
      contentQuality,
      preferenceFit,
    }
  }

  private computeOverallScore(
    subscores: VideoScoringBreakdown,
    weights: GenericRetrievalWeights,
  ): number {
    const raw =
      subscores.topicRelevance * weights.topicRelevance +
      subscores.goalAlignment * weights.goalAlignment +
      subscores.skillAlignment * weights.skillAlignment +
      subscores.difficultyFit * weights.difficultyFit +
      subscores.curriculumFit * weights.curriculumFit +
      subscores.prerequisiteFit * weights.prerequisiteFit +
      subscores.transcriptCoverage * weights.transcriptCoverage +
      subscores.learnerFit * weights.learnerFit +
      subscores.contentQuality * weights.contentQuality +
      subscores.preferenceFit * weights.preferenceFit

    return Math.min(100, Math.max(0, Math.round(raw)))
  }

  private determineCurriculumRole(
    subscores: VideoScoringBreakdown,
    analysis: TranscriptAnalysisResult,
    spec: RetrievalSpecification,
  ): CurriculumRole {
    if (spec.weakSkills.length > 0 && subscores.prerequisiteFit >= 90) {
      return 'FOUNDATIONAL_PREREQUISITE'
    }
    if (analysis.practicalCoverage >= 0.6) {
      return 'PRACTICAL_DEMONSTRATION'
    }
    if (analysis.estimatedDifficulty === 'ADVANCED' || subscores.curriculumFit >= 95) {
      return 'DEEP_DIVE'
    }
    return 'CORE_LESSON'
  }

  private formulateReason(
    _video: YouTubeVideoMetadata,
    subscores: VideoScoringBreakdown,
    analysis: TranscriptAnalysisResult,
    spec: RetrievalSpecification,
  ): string {
    const reasons: string[] = []
    if (subscores.skillAlignment >= 85) {
      reasons.push(`Direct pedagogical alignment with ${spec.currentSkill.name}`)
    }
    if (subscores.difficultyFit >= 90) {
      reasons.push(`Ideal ${spec.learnerLevel.toLowerCase()} difficulty match`)
    }
    if (subscores.prerequisiteFit >= 90 && spec.weakSkills.length > 0) {
      reasons.push('Reinforces learner prerequisite gaps')
    }
    if (analysis.practicalCoverage >= 0.5) {
      reasons.push('Includes hands-on demonstrations')
    }
    if (subscores.transcriptCoverage >= 80) {
      reasons.push(
        `${String(subscores.transcriptCoverage)}% learning objective coverage in transcript`,
      )
    }

    return reasons.length > 0
      ? reasons.join('; ')
      : `Selected based on high educational fit for ${spec.subject}`
  }

  /**
   * Applies Generic Diversity Filtering (Section 14):
   * Ensures final recommendations avoid duplicate channels and redundant formats,
   * while guaranteeing that diversity does NOT override strong relevance.
   */
  private applyDiversityFilter(
    scored: ScoredVideoRecommendation[],
    maxReturn: number,
  ): ScoredVideoRecommendation[] {
    if (scored.length <= maxReturn) return scored
    const selected: ScoredVideoRecommendation[] = []
    const seenChannels = new Set<string>()

    // Pass 1: Select diverse high-scoring videos across different channels & roles
    for (const item of scored) {
      const channel = item.video.channelName.toLowerCase()
      if (!seenChannels.has(channel) || selected.length < 2) {
        selected.push(item)
        seenChannels.add(channel)
        if (selected.length >= maxReturn) break
      } else {
        // Channel already seen. Check if best alternative from an unseen channel has a large score gap
        const nextAlternative = scored.find(
          (s) =>
            !selected.some((sel) => sel.video.id === s.video.id) &&
            !seenChannels.has(s.video.channelName.toLowerCase()),
        )
        // If no alternative exists or this item is >= 15 pts better, keep it (relevance over diversity)
        if (!nextAlternative || item.overallScore - nextAlternative.overallScore >= 15) {
          selected.push(item)
          if (selected.length >= maxReturn) break
        }
      }
    }

    // Pass 2: If we still need more to meet maxReturn, fill from remaining scored items
    if (selected.length < maxReturn) {
      for (const item of scored) {
        if (!selected.some((s) => s.video.id === item.video.id)) {
          selected.push(item)
          if (selected.length >= maxReturn) break
        }
      }
    }

    return selected
  }

  private detectTargetLanguage(spec: RetrievalSpecification): string | null {
    const text = `${spec.subject} ${spec.currentSkill.name} ${spec.goal}`.toLowerCase()
    if (/\bpython\b/.test(text)) return 'python'
    if (/\bjavascript\b|\btypescript\b/.test(text)) return 'javascript'
    if (/\bjava\b/.test(text) && !/\bjavascript\b/.test(text)) return 'java'
    if (/\bsql\b|\bpostgres\b|\bmysql\b/.test(text)) return 'sql'
    if (/\bc\+\+\b/.test(text)) return 'c++'
    if (/\brust\b/.test(text)) return 'rust'
    return null
  }

  private isConflictingLanguage(targetLang: string, titleLower: string): boolean {
    if (targetLang === 'python') {
      if (
        /\bc programming\b|\bin c\b|\bin java\b|\bc\+\+\b/.test(titleLower) &&
        !/\bpython\b/.test(titleLower)
      ) {
        return true
      }
    } else if (targetLang === 'java') {
      if (
        /\bpython\b|\bin c\b|\bc programming\b|\bjavascript\b/.test(titleLower) &&
        !/\bjava\b/.test(titleLower)
      ) {
        return true
      }
    } else if (targetLang === 'sql') {
      if (/\bexcel\b|\bpower bi\b/.test(titleLower) && !/\bsql\b/.test(titleLower)) {
        return true
      }
    }
    return false
  }

  private hasPartialMatch(str: string, term: string): boolean {
    const words = term.split(/\s+/).filter((w) => w.length > 3)
    return words.some((w) => str.includes(w))
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 3 && !['want', 'learn', 'with', 'from', 'help'].includes(w))
  }
}
