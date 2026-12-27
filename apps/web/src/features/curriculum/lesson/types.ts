export interface TranscriptSegment {
  id: string
  start: number
  end: number
  text: string
  topic: string
}

export interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface ChapterItem {
  time: number
  label: string
  duration?: string
}

export interface LessonSkillItem {
  id: string
  name: string
  status: 'MASTERED' | 'PROFICIENT' | 'LEARNING' | 'LOCKED'
  mastery: number
  levelLabel: string
}

export interface AlternativeResourceItem {
  id: string
  title: string
  platform: 'YouTube' | 'Coursera' | 'Documentation' | 'Article'
  duration: string
  author: string
  url: string
  badge: string
  coverage: number
  description: string
}

export interface LabPlatformLink {
  name: string
  url: string
  description: string
  badge?: string
  domainCategory?: string
}

export interface LabTaskStep {
  stepNumber: number
  instruction: string
  commandSnippet?: string
}

export interface LabDetails {
  title: string
  scenario: string
  phaseLabel?: string
  steps: LabTaskStep[]
  verificationChecklist: string[]
  externalPlatforms?: LabPlatformLink[]
  directLaunchUrl?: string
}
