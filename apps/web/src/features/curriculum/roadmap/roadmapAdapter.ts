import {
  type GraphEdgeItem,
  type PersonalizedGraphPayload,
  type PersonalizedSkillNode,
  type SkillMasteryStatus,
} from '../../../services/skill-graph.service'

import {
  type LearningObjective,
  type ModuleStatus,
  type PracticeTask,
  type RoadmapModule,
  type RoadmapResource,
  type RoadmapTrack,
  type SkippedTopicItem,
  parseModuleTitleAndPhase,
} from './types'

export interface ApiRoadmapPrerequisites {
  isFallback?: boolean | undefined
  [key: string]: unknown
}

export interface ApiRoadmapItem {
  id?: string
  title: string
  type?: 'VIDEO' | 'ARTICLE' | 'EXERCISE' | 'QUIZ' | (string & {})
  estMinutes?: number
  duration?: string
  skillSlug?: string
  isRequired?: boolean
  isCompleted?: boolean
  isCurrent?: boolean
  orderIndex?: number
  primaryResourceId?: string | null
  primaryResource?: {
    id: string
    title: string
    url?: string
    thumbnailUrl?: string
    channelName?: string
    durationSeconds?: number
    description?: string
  } | null
}

export interface ApiRoadmapModule {
  id?: string | undefined
  title: string
  phase?: string | undefined
  description?: string | undefined
  reason?: string | undefined
  estimatedHours?: number | undefined
  weekStart?: number | undefined
  weekEnd?: number | undefined
  priority?: string | undefined
  orderIndex?: number | undefined
  isUnlocked?: boolean | undefined
  isCompleted?: boolean | undefined
  items?: ApiRoadmapItem[] | undefined
}

export interface ApiRoadmap {
  id: string
  title: string
  domain?: string | undefined
  description?: string | undefined
  status?: string | undefined
  totalHours?: number | undefined
  completedHours?: number | undefined
  durationWeeks?: number | undefined
  skippedTopics?: SkippedTopicItem[] | string | null | undefined
  isFallback?: boolean | undefined
  prerequisites?: ApiRoadmapPrerequisites | string | null | undefined
  modules: ApiRoadmapModule[]
  createdAt?: string | undefined
  updatedAt?: string | undefined
}

function resolveIconType(title: string): string {
  const t = title.toLowerCase()
  if (t.includes('node')) return 'node'
  if (t.includes('html')) return 'html'
  if (t.includes('css')) return 'css'
  if (t.includes('javascript') || /\bjs\b/.test(t)) return 'javascript'
  if (t.includes('git')) return 'git'
  if (t.includes('react')) return 'react'
  if (t.includes('express')) return 'express'
  if (t.includes('database') || t.includes('sql') || t.includes('mongo') || t.includes('postgres'))
    return 'database'
  if (t.includes('auth') || t.includes('security') || t.includes('jwt')) return 'auth'
  if (t.includes('deploy') || t.includes('cloud') || t.includes('devops') || t.includes('docker'))
    return 'deployment'
  if (t.includes('project') || t.includes('capstone')) return 'project'
  if (t.includes('python')) return 'python'
  if (t.includes('function')) return 'functions'
  if (t.includes('oop') || t.includes('object')) return 'oop'
  if (t.includes('numpy')) return 'numpy'
  if (t.includes('panda')) return 'pandas'
  if (t.includes('data')) return 'data-analysis'
  if (t.includes('deep learning')) return 'deep-learning'
  if (t.includes('ml') || t.includes('machine learning')) return 'ml'
  if (t.includes('nlp')) return 'nlp'
  if (t.includes('llm')) return 'llm'
  if (t.includes('rag')) return 'rag'
  if (t.includes('agent')) return 'agents'
  return 'code'
}

export function getRoadmapFallbackFlag(
  roadmap: Pick<ApiRoadmap, 'isFallback' | 'prerequisites'>,
): boolean | undefined {
  if (roadmap.isFallback !== undefined) {
    return roadmap.isFallback
  }
  if (!roadmap.prerequisites) {
    return undefined
  }
  let prereqs: unknown = roadmap.prerequisites
  if (typeof prereqs === 'string') {
    try {
      prereqs = JSON.parse(prereqs)
    } catch {
      return undefined
    }
  }
  if (typeof prereqs === 'object' && prereqs !== null && 'isFallback' in prereqs) {
    const flag = (prereqs as { isFallback?: unknown }).isFallback
    return typeof flag === 'boolean' ? flag : undefined
  }
  return undefined
}

export function parseSkippedTopics(skippedTopics: ApiRoadmap['skippedTopics']): SkippedTopicItem[] {
  if (!skippedTopics) {
    return []
  }
  if (typeof skippedTopics === 'string') {
    const parsed: unknown = JSON.parse(skippedTopics)
    return Array.isArray(parsed) ? (parsed as SkippedTopicItem[]) : []
  }
  return skippedTopics
}

/**
 * Transforms any API Roadmap or user-created curriculum into a visual interactive RoadmapTrack.
 * Places rectangular modules along an alternating snake/game-progression curve path.
 */
export function convertRoadmapToTrack(apiRoadmap: ApiRoadmap): RoadmapTrack {
  const rawModules = apiRoadmap.modules
  const sortedModules = [...rawModules].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))

  const modules: RoadmapModule[] = sortedModules.map((mod, idx) => {
    const modId = mod.id ?? `mod-${String(idx + 1)}`
    const iconType = resolveIconType(mod.title)

    // Calculate curved snake coordinates: 3 columns per row
    const COLS_PER_ROW = 3
    const row = Math.floor(idx / COLS_PER_ROW)
    const colInRow = idx % COLS_PER_ROW
    const isEvenRow = row % 2 === 0
    const col = isEvenRow ? colInRow : COLS_PER_ROW - 1 - colInRow

    const x = 80 + col * 340
    const baseY = 100 + row * 270
    const y = colInRow === 1 ? baseY + 25 : baseY

    // Connected learning path prerequisites and sequential flow
    const prevMod = sortedModules[idx - 1]
    const nextMod = sortedModules[idx + 1]
    const prevModId = prevMod ? (prevMod.id ?? `mod-${String(idx)}`) : null
    const nextModId = nextMod ? (nextMod.id ?? `mod-${String(idx + 2)}`) : null

    const prerequisites = prevModId ? [prevModId] : []
    const nextModules = nextModId ? [nextModId] : []

    // Progress calculation
    const items = mod.items ?? []
    const completedItems = items.filter((it) => it.isCompleted).length
    const progress =
      items.length > 0
        ? Math.round((completedItems / items.length) * 100)
        : mod.isCompleted
          ? 100
          : 0

    // Determine status
    let status: ModuleStatus = 'LOCKED'
    if (mod.isCompleted || progress === 100) {
      status = 'COMPLETED'
    } else if (mod.isUnlocked || idx === 0 || prevMod?.isCompleted) {
      const firstIncompleteIdx = sortedModules.findIndex(
        (m) =>
          !m.isCompleted &&
          (m.items ?? []).filter((it) => it.isCompleted).length < (m.items ?? []).length,
      )
      status =
        idx === (firstIncompleteIdx === -1 ? 0 : firstIncompleteIdx) ? 'CURRENT' : 'AVAILABLE'
    }

    const objectives: LearningObjective[] =
      items.length > 0
        ? items.map((it, itIdx) => ({
            id: `${modId}-obj-${String(itIdx + 1)}`,
            text: it.title,
            completed: !!it.isCompleted,
          }))
        : [
            {
              id: `${modId}-obj-1`,
              text: `Core fundamentals and patterns of ${mod.title}`,
              completed: !!mod.isCompleted,
            },
            {
              id: `${modId}-obj-2`,
              text: `Hands-on practical implementation`,
              completed: !!mod.isCompleted,
            },
          ]

    const resources: RoadmapResource[] = items
      .filter((it) => it.type === 'VIDEO' || it.type === 'ARTICLE')
      .map((it, itIdx) => ({
        id: it.primaryResource?.id ?? it.id ?? `${modId}-res-${String(itIdx + 1)}`,
        title: it.primaryResource?.title ?? it.title,
        type: it.type === 'VIDEO' ? 'video' : 'article',
        duration: it.primaryResource?.durationSeconds
          ? `${String(Math.ceil(it.primaryResource.durationSeconds / 60))} min`
          : `${String(it.estMinutes ?? 15)} min`,
        matchScore: 95,
        url: it.primaryResource?.url,
        thumbnailUrl: it.primaryResource?.thumbnailUrl,
      }))

    if (resources.length === 0) {
      resources.push({
        id: `${modId}-res-default`,
        title: `${mod.title} Comprehensive Guide`,
        type: 'article',
        duration: '25 min',
        matchScore: 94,
      })
    }

    const practiceTasks: PracticeTask[] = items
      .filter((it) => it.type === 'EXERCISE' || it.type === 'QUIZ')
      .map((it, itIdx) => ({
        id: it.id ?? `${modId}-task-${String(itIdx + 1)}`,
        title: it.title,
        difficulty: 'Medium',
        points: 80,
        completed: !!it.isCompleted,
      }))

    if (practiceTasks.length === 0) {
      practiceTasks.push({
        id: `${modId}-task-default`,
        title: `${mod.title} Mastery Challenge`,
        difficulty: 'Medium',
        points: 100,
        completed: !!mod.isCompleted,
      })
    }

    const totalMinutes = items.reduce((acc, it) => acc + (it.estMinutes ?? 20), 0)
    const estimatedTime = `${String(Math.max(1, Math.round((totalMinutes / 60) * 10) / 10))} hrs`

    const { phaseName } = parseModuleTitleAndPhase(mod.title)
    const fallbackPhase = mod.weekStart
      ? `Phase ${String(Math.max(1, Math.ceil(mod.weekStart / 3)))}`
      : `Phase ${String(Math.max(1, Math.floor(idx / 3) + 1))}`

    return {
      id: modId,
      number: idx + 1,
      title: mod.title,
      shortDescription:
        mod.description ??
        `Core concepts, architecture, and practical implementation for ${mod.title}.`,
      iconType,
      status,
      progress,
      position: { x, y },
      prerequisites,
      nextModules,
      estimatedTime: mod.estimatedHours ? `${String(mod.estimatedHours)} hrs` : estimatedTime,
      objectives,
      resources,
      practiceTasks,
      notes: [mod.description ?? `Key concepts and production best practices for ${mod.title}.`],
      reason: mod.reason,
      weekStart: mod.weekStart,
      weekEnd: mod.weekEnd,
      priority: mod.priority,
      phase: phaseName ?? fallbackPhase,
    }
  })

  const parsedSkippedTopics = parseSkippedTopics(apiRoadmap.skippedTopics)
  const isFallback = Boolean(getRoadmapFallbackFlag(apiRoadmap))

  return {
    id: apiRoadmap.id,
    title: apiRoadmap.title.replace(/^personalized\s*:\s*/i, '').trim(),
    category: apiRoadmap.domain ?? 'Curriculum',
    subtitle: 'Follow the connected learning path, complete modules, and build mastery.',
    description:
      apiRoadmap.description ??
      `Comprehensive customized learning roadmap for ${apiRoadmap.title}.`,
    durationWeeks: apiRoadmap.durationWeeks,
    totalHours: apiRoadmap.totalHours,
    skippedTopics: parsedSkippedTopics,
    isFallback,
    modules,
  }
}

/**
 * Converts a RoadmapTrack to a PersonalizedGraphPayload.
 * Ensures the Skill Graph DAG and Linked List views visually represent the SAME roadmap data.
 */
export function convertTrackToGraphPayload(track: RoadmapTrack): PersonalizedGraphPayload {
  const nodes: PersonalizedSkillNode[] = track.modules.map((m) => {
    let status: SkillMasteryStatus = 'LOCKED'
    if (m.status === 'COMPLETED') status = 'MASTERED'
    else if (m.status === 'CURRENT') status = 'LEARNING'
    else if (m.status === 'AVAILABLE' || m.status === 'NEXT') status = 'AVAILABLE'
    else status = 'LOCKED'

    return {
      id: m.id,
      slug: m.id,
      name: m.title,
      description: m.shortDescription,
      domain: track.category,
      subject: track.title,
      skillType: 'CORE',
      difficulty: m.number > 8 ? 3 : m.number > 4 ? 2 : 1,
      estimatedMinutes: 45,
      learningObjectives: m.objectives.map((o) => o.text),
      prerequisites: m.prerequisites,
      dependents: m.nextModules,
      mastery: m.progress,
      confidence: 0.9,
      status,
      isUnlocked: m.status !== 'LOCKED',
      isRecommended: m.status === 'CURRENT',
      missingPrerequisites: [],
      exposureCount: 1,
      successCount: 1,
      failureCount: 0,
      lastStudiedAt: null,
      prerequisitesCount: m.prerequisites.length,
      dependentsCount: m.nextModules.length,
      matchScore: 95,
      progress: m.progress,
    }
  })

  const edges: GraphEdgeItem[] = []
  track.modules.forEach((m) => {
    m.nextModules.forEach((nextId) => {
      edges.push({
        id: `edge-${m.id}->${nextId}`,
        source: m.id,
        target: nextId,
        relationshipType: 'PREREQUISITE',
        strength: 1.0,
      })
    })
  })

  const currentMod = track.modules.find((m) => m.status === 'CURRENT')
  const nextRecommendedSkill = currentMod
    ? (nodes.find((n) => n.id === currentMod.id) ?? null)
    : (nodes[0] ?? null)

  const totalProgress =
    track.modules.length > 0
      ? Math.round(track.modules.reduce((acc, m) => acc + m.progress, 0) / track.modules.length)
      : 0

  const masteredCount = nodes.filter((n) => n.status === 'MASTERED').length
  const availableCount = nodes.filter((n) => n.status === 'AVAILABLE').length
  const lockedCount = nodes.filter((n) => n.status === 'LOCKED').length
  const learningCount = nodes.filter((n) => n.status === 'LEARNING').length

  return {
    domain: track.category,
    nodes,
    edges,
    nextRecommendedSkill,
    stats: {
      totalSkills: nodes.length,
      masteredCount,
      availableCount,
      lockedCount,
      learningCount,
      overallMasteryPct: totalProgress,
    },
  }
}
