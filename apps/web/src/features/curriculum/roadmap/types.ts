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
}

export interface RoadmapTrack {
  id: string
  title: string
  category: string
  subtitle: string
  description: string
  modules: RoadmapModule[]
}
