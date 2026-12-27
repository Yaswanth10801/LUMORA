import type { YouTubeVideoMetadata } from '../youtube/youtube.service'

export type LearnerProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

export type InstructionalContentType =
  | 'CONCEPTUAL'
  | 'PRACTICAL_DEMO'
  | 'COMPREHENSIVE_TUTORIAL'
  | 'STEP_BY_STEP'
  | 'EXERCISE_WALKTHROUGH'
  | 'DEEP_DIVE'

export type CurriculumRole =
  | 'CORE_LESSON'
  | 'FOUNDATIONAL_PREREQUISITE'
  | 'PRACTICAL_DEMONSTRATION'
  | 'DEEP_DIVE'
  | 'ALTERNATIVE_PERSPECTIVE'

/**
 * Universal, domain-agnostic specification required to retrieve educational
 * video content for an arbitrary learning goal and learner.
 *
 * CRITICAL: Contains ZERO domain-specific keywords or fields (e.g. no sqlJoin, javaLib, etc.)
 */
export interface RetrievalSpecification {
  /** The raw natural-language goal from the user */
  goal: string

  /** Broad domain dynamically inferred (e.g., 'Music & Audio', 'Biological Sciences', 'Visual Arts') */
  domain: string

  /** Primary subject dynamically inferred (e.g., 'Acoustic Guitar', 'Cell Biology', 'Digital Illustration') */
  subject: string

  /** Targeted pedagogical objective for the current item */
  learningObjective: string

  /** The specific skill being targeted */
  currentSkill: {
    slug: string
    name: string
    description?: string
    difficulty?: number
  }

  /** Required prerequisite skills identified in the skill DAG */
  prerequisiteSkills: string[]

  /** Skills where the learner has demonstrated gaps or misconceptions */
  weakSkills: string[]

  /** Assessed or stated learner level */
  learnerLevel: LearnerProficiencyLevel

  /** Target difficulty rating from 1 to 5 */
  targetDifficulty: number

  /** Position within the overarching curriculum */
  curriculumContext: {
    moduleIndex: number
    totalModules: number
    moduleTitle?: string
    phaseName?: string
  }

  /** Instructional format preference */
  contentType: InstructionalContentType

  /** Preferred natural language (ISO 639-1, default 'en') */
  language: string

  /** Desired duration limits */
  durationPreferenceMinutes: {
    min?: number
    max?: number
    target?: number
  }

  /** Learner format preferences */
  contentPreferences: {
    practicalEmphasis?: boolean
    conceptualDepth?: boolean
    projectBased?: boolean
  }
}

/**
 * Domain-agnostic educational analysis of a video's transcript.
 */
export interface TranscriptAnalysisResult {
  /** Specific learning concepts taught in the video */
  conceptsCovered: string[]

  /** Expected concepts that are missing or omitted relative to the objective */
  conceptsMissing: string[]

  /** Assumed background knowledge or prerequisites */
  prerequisiteConcepts: string[]

  /** Concrete examples, demos, or exercises demonstrated */
  examplesCovered: string[]

  /** Estimated proportion of practical hands-on demonstration (0.0 to 1.0) */
  practicalCoverage: number

  /** Estimated proportion of theoretical / conceptual explanation (0.0 to 1.0) */
  conceptualCoverage: number

  /** Assessed difficulty level based on vocabulary and pacing */
  estimatedDifficulty: LearnerProficiencyLevel

  /** Proportion of target learning objective addressed (0.0 to 1.0) */
  learningObjectiveCoverage: number

  /** Natural language summary of pedagogical strengths */
  pedagogicalSummary: string

  /**
   * TRUE only when analysis was performed on real transcript text.
   * FALSE when transcriptText was empty/unavailable — all transcript-derived
   * scores should be treated as neutral and not used as evidence.
   */
  transcriptWasReal: boolean
}

/**
 * Detailed multi-factor scores for a candidate video.
 */
export interface VideoScoringBreakdown {
  topicRelevance: number // 0-100
  goalAlignment: number // 0-100
  skillAlignment: number // 0-100
  difficultyFit: number // 0-100
  curriculumFit: number // 0-100
  prerequisiteFit: number // 0-100
  transcriptCoverage: number // 0-100
  learnerFit: number // 0-100
  contentQuality: number // 0-100
  preferenceFit: number // 0-100
}

/**
 * Final ranked video recommendation output.
 */
export interface ScoredVideoRecommendation {
  video: YouTubeVideoMetadata
  overallScore: number // 0-100
  subscores: VideoScoringBreakdown
  transcriptAnalysis: TranscriptAnalysisResult
  curriculumRole: CurriculumRole
  reason: string
  confidence: number // 0.0 - 1.0
}

/**
 * Configurable weights for generic scoring.
 */
export interface GenericRetrievalWeights {
  topicRelevance: number // default 0.20
  goalAlignment: number // default 0.15
  skillAlignment: number // default 0.15
  difficultyFit: number // default 0.10
  curriculumFit: number // default 0.10
  prerequisiteFit: number // default 0.10
  transcriptCoverage: number // default 0.10
  learnerFit: number // default 0.05
  contentQuality: number // default 0.03
  preferenceFit: number // default 0.02
}

export const DEFAULT_RETRIEVAL_WEIGHTS: GenericRetrievalWeights = {
  topicRelevance: 0.2,
  goalAlignment: 0.15,
  skillAlignment: 0.15,
  difficultyFit: 0.1,
  curriculumFit: 0.1,
  prerequisiteFit: 0.1,
  transcriptCoverage: 0.1,
  learnerFit: 0.05,
  contentQuality: 0.03,
  preferenceFit: 0.02,
}

/**
 * Baseline vs Proposed comparison metrics for evaluation.
 */
export interface RetrievalComparisonReport {
  goal: string
  subject: string
  baseline: {
    query: string
    recommendations: YouTubeVideoMetadata[]
    averageRelevanceScore: number
    objectiveCoverageScore: number
    learnerFitScore: number
    diversityIndex: number
  }
  proposed: {
    spec: RetrievalSpecification
    queries: string[]
    candidatePoolSize: number
    recommendations: ScoredVideoRecommendation[]
    averageRelevanceScore: number
    objectiveCoverageScore: number
    learnerFitScore: number
    diversityIndex: number
  }
  improvements: {
    objectiveCoverageDelta: number
    learnerFitDelta: number
    relevanceDelta: number
    diversityDelta: number
  }
  summary: string
}
