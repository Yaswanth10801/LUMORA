export type DifficultyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type DepthLevel = 'SHALLOW' | 'MODERATE' | 'DEEP' | 'COMPREHENSIVE'
export type ResourceTypeEnum =
  | 'CONCEPT_EXPLANATION'
  | 'TUTORIAL'
  | 'CRASH_COURSE'
  | 'PROJECT'
  | 'PRACTICAL_DEMO'
  | 'LECTURE'
  | 'DEEP_DIVE'

export type CompletenessDepth =
  | 'TOO_SHALLOW'
  | 'APPROPRIATE'
  | 'TOO_ADVANCED'
  | 'TOO_BROAD'
  | 'HIGHLY_FOCUSED'

export interface UserLearningIntent {
  mainTopic: string
  concept: string
  subtopics: string[]
  learningObjective: string
  expectedOutcome?: string
  requiredDepth?: DepthLevel
  requestedDifficulty?: DifficultyLevel
  requestedLanguage?: string
  durationConstraintMinutes?: {
    min?: number
    max?: number
    target?: number
  }
  resourceTypePreference?: ResourceTypeEnum
}

export interface LearnerContext {
  userId?: string
  currentSkillSlug?: string
  currentSkillName?: string
  userLevel?: DifficultyLevel
  completedSkillSlugs?: string[]
  prerequisiteSkillSlugs?: string[]
  missingPrerequisiteSlugs?: string[]
  weakAreas?: string[]
  watchedVideoIds?: string[]
  preferredLanguage?: string
  availableMinutes?: number
}

export interface VideoCandidate {
  id: string
  title: string
  description?: string | null
  channelName?: string | null
  channelId?: string | null
  url?: string
  thumbnailUrl?: string | null
  viewCount: number
  likeCount: number
  durationSeconds: number
  publishedAt?: Date | null
  tags?: string[]
  language?: string
  hasTranscript: boolean
  transcriptText?: string | null
  transcriptSegments?: { start: number; end: number; text: string }[] | null
  domain?: string
  embeddable?: boolean
}

export interface VideoAnalysisResult {
  videoId: string
  relevanceScore: number // 0-100
  objectiveCoverage: number // 0-100
  learnerLevelMatch: number // 0-100
  curriculumMatch: number // 0-100
  contentQuality: number // 0-100
  teachingQuality: number // 0-100
  durationFit: number // 0-100
  languageMatch: number // 0-100
  freshnessScore: number // 0-100
  engagementScore: number // 0-100
  alreadyWatched: boolean
  overallScore: number // 0-100
  coveredTopics: string[]
  missingTopics: string[]
  resourceType: ResourceTypeEnum
  completenessDepth: CompletenessDepth
  reason: string
}

export interface RankingWeights {
  topicRelevance: number // default 0.20
  objectiveCoverage: number // default 0.20
  learnerLevelMatch: number // default 0.15
  curriculumMatch: number // default 0.15
  contentQuality: number // default 0.10
  teachingQuality: number // default 0.05
  durationFit: number // default 0.05
  languageMatch: number // default 0.03
  freshness: number // default 0.03
  engagement: number // default 0.04
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  topicRelevance: 0.2,
  objectiveCoverage: 0.2,
  learnerLevelMatch: 0.15,
  curriculumMatch: 0.15,
  contentQuality: 0.1,
  teachingQuality: 0.05,
  durationFit: 0.05,
  languageMatch: 0.03,
  freshness: 0.03,
  engagement: 0.04,
}

export const AUTHORIZED_CHANNELS = [
  'freecodecamp',
  'bytebytego',
  'fireship',
  'academind',
  'traversy media',
  'hussein nasser',
  'mit opencourseware',
  'stanford',
  'harvard',
  'web.dev',
  'mdn web docs',
  'postgresql documentation',
  'corey schafer',
  'arjancodes',
  'sentdex',
  '3blue1brown',
  'statquest',
  'tech with tim',
  'kevin powell',
  'dave gray',
  'programming with mosh',
]
