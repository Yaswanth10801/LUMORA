export type ModuleStatus = 'COMPLETED' | 'CURRENT' | 'NEXT' | 'LOCKED' | 'AVAILABLE'

export interface LearningObjective {
  id: string
  text: string
  completed: boolean
}

export interface RoadmapResource {
  id: string
  title: string
  type: 'video' | 'practice' | 'article'
  duration: string
  matchScore: number
  thumbnailUrl?: string | undefined
  url?: string | undefined
}

export interface PracticeTask {
  id: string
  title: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  points: number
  completed?: boolean
}

export interface RoadmapModule {
  id: string
  number: number
  title: string
  shortDescription: string
  iconType:
    | 'python'
    | 'functions'
    | 'oop'
    | 'numpy'
    | 'pandas'
    | 'data-analysis'
    | 'ml'
    | 'deep-learning'
    | 'nlp'
    | 'llm'
    | 'rag'
    | 'agents'
    | 'html'
    | 'css'
    | 'javascript'
    | 'git'
    | 'react'
    | 'node'
    | 'express'
    | 'database'
    | 'auth'
    | 'deployment'
    | 'project'
    | (string & {})
  status: ModuleStatus
  progress: number
  position: { x: number; y: number }
  prerequisites: string[]
  nextModules: string[]
  estimatedTime: string
  objectives: LearningObjective[]
  resources: RoadmapResource[]
  practiceTasks: PracticeTask[]
  notes: string[]
  reason?: string | undefined
  weekStart?: number | undefined
  weekEnd?: number | undefined
  priority?: 'HIGH' | 'MEDIUM' | 'FOUNDATIONAL' | 'REVISION' | (string & {}) | undefined
  phase?: string | undefined
}

export interface SkippedTopicItem {
  skillSlug: string
  skillName: string
  mastery: number
  reason: string
}

export interface RoadmapTrack {
  id: string
  title: string
  category: string
  subtitle: string
  description: string
  durationWeeks?: number | undefined
  totalHours?: number | undefined
  skippedTopics?: SkippedTopicItem[] | undefined
  isFallback?: boolean | undefined
  modules: RoadmapModule[]
}

/**
 * Extracts any "Phase X — " prefix from module titles to present clean, readable names
 * and isolated Phase tags across cards, headers, and navigation drawers.
 */
export function parseModuleTitleAndPhase(rawTitle: string): {
  cleanTitle: string
  phaseName: string | null
} {
  if (!rawTitle) return { cleanTitle: '', phaseName: null }
  const match = /^(Phase\s*\d+)\s*[-—–:]\s*(.+)$/i.exec(rawTitle)
  if (match?.[1] && match[2]) {
    return {
      phaseName: match[1].trim(),
      cleanTitle: match[2].trim(),
    }
  }
  return {
    phaseName: null,
    cleanTitle: rawTitle.trim(),
  }
}
