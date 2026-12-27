import { API_BASE, getAuthHeaders } from '../lib/apiBase'

export interface TodayStats {
  todayMinutes: number
  todayGoalMinutes: number
  currentStreak: number
  longestStreak: number
  flashcardsDueCount: number
  nextLesson: {
    title: string
    path: string
  }
}

export interface ProgressStats {
  roadmapCompletion: number
  skillsMastered: number
  totalSkills: number
  totalHoursInvested: number
  totalLessonsCompleted: number
  totalQuizzesAttempted: number
  totalXpEarned?: number
  projectedFinishDate: string | null
  estimatedWeeksRemaining: number | null
  projectionBasis: string
  completedCoursesCount?: number
  inProgressCoursesCount?: number
  totalCoursesCount?: number
}

export interface CourseProgressItem {
  id: string
  title: string
  domain: string
  status: 'COMPLETED' | 'IN_PROGRESS'
  progressPercent: number
  completedItems: number
  totalItems: number
  modulesCount: number
  totalHours: number
  updatedAt: string
}

export interface VelocityStats {
  skillsPerWeek: number
  targetSkillsPerWeek: number
  trend: 'accelerating' | 'on_track' | 'lagging'
  weeksActive: number
  totalSkillsMastered: number
}

export interface WeakTopicItem {
  id?: string
  skillId?: string
  skillSlug: string
  skillName: string
  domain?: string
  subject?: string
  score: number
  level: string
  decayDays: number
  recommendation: string
}

export interface DropOffRisk {
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'
  riskScore: number
  factors: string[]
  recommendedAction: string
}

export interface OptimalStudyTime {
  optimalTimeWindow: string
  peakPerformanceHour: number
  averageSessionMinutes: number
  insights: string
}

export interface WeeklyReportData {
  id: string
  weekStartDate: string
  weekEndDate: string
  skillsLearned: string[]
  skillsImproved: string[]
  skillsSlipping: string[]
  focusNextWeek: string[]
  summary: string
  encouragement: string
  hoursInvested: number
  quizAccuracy: number
  isRead: boolean
}

export interface DashboardData {
  today: TodayStats
  progress: ProgressStats
  courses?: CourseProgressItem[]
  velocity: VelocityStats
  weakTopics: WeakTopicItem[]
  dropOffRisk: DropOffRisk
  optimalStudyTime: OptimalStudyTime
  weeklyReport: WeeklyReportData
}

export interface HeatmapDay {
  date: string
  minutes: number
  count: number
  intensity: 0 | 1 | 2 | 3 | 4
  lessonsCompleted?: number
  quizzesAttempted?: number
  flashcardsReviewed?: number
  xpEarned?: number
}

export interface SkillMasteryItem {
  id: string
  skillId: string
  skillSlug: string
  skillName: string
  domain: string
  subject: string
  difficulty: number
  score: number
  level: 'NOT_STARTED' | 'LEARNING' | 'FAMILIAR' | 'PROFICIENT' | 'MASTERED'
  contentScore: number
  quizScore: number
  flashcardScore: number
  recencyScore: number
  decayDays: number
  lastPracticedAt: string | null
}

export interface RetentionPoint {
  day: number
  retention: number
}

async function getHeaders(overrideActiveId?: string): Promise<Record<string, string>> {
  const extra: Record<string, string> = {}
  try {
    const activeId = overrideActiveId ?? localStorage.getItem('lumora_active_roadmap_id')
    if (activeId) {
      extra['x-active-roadmap-id'] = activeId
    }
  } catch {
    // ignore storage access errors
  }
  return getAuthHeaders(extra)
}

export const analyticsService = {
  async getDashboard(activeRoadmapId?: string): Promise<DashboardData> {
    const headers = await getHeaders(activeRoadmapId)
    const url = activeRoadmapId
      ? `${API_BASE}/analytics/dashboard?roadmapId=${encodeURIComponent(activeRoadmapId)}`
      : `${API_BASE}/analytics/dashboard`
    const res = await fetch(url, { headers, cache: 'no-store' })
    if (!res.ok) throw new Error('Failed to fetch dashboard analytics')
    return (await res.json()) as DashboardData
  },

  async getHeatmap(days = 365): Promise<HeatmapDay[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/heatmap?days=${String(days)}`, {
      headers,
      cache: 'no-store',
    })
    if (!res.ok) throw new Error('Failed to fetch study heatmap')
    return (await res.json()) as HeatmapDay[]
  },

  async getMasteries(): Promise<SkillMasteryItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/mastery`, { headers, cache: 'no-store' })
    if (!res.ok) throw new Error('Failed to fetch skill masteries')
    return (await res.json()) as SkillMasteryItem[]
  },

  async getWeakTopics(limit = 5): Promise<WeakTopicItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/weak-topics?limit=${String(limit)}`, {
      headers,
      cache: 'no-store',
    })
    if (!res.ok) throw new Error('Failed to fetch weak topics')
    return (await res.json()) as WeakTopicItem[]
  },

  async getRetentionCurve(): Promise<RetentionPoint[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/retention-curve`, {
      headers,
      cache: 'no-store',
    })
    if (!res.ok) throw new Error('Failed to fetch retention curve')
    return (await res.json()) as RetentionPoint[]
  },

  async getWeeklyReport(): Promise<WeeklyReportData> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/weekly-report`, {
      headers,
      cache: 'no-store',
    })
    if (!res.ok) throw new Error('Failed to fetch weekly report')
    return (await res.json()) as WeeklyReportData
  },

  async recordActivity(
    minutes: number,
    activityType?: 'lesson' | 'quiz' | 'flashcard' | 'practice' | 'reading',
    skillSlug?: string,
  ): Promise<{ success: boolean }> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/activity`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ minutes, activityType, skillSlug }),
    })
    if (!res.ok) throw new Error('Failed to record activity')
    return (await res.json()) as { success: boolean }
  },

  async recordMasteryEvidence(payload: {
    skillSlug: string
    contentScore?: number | undefined
    quizScore?: number | undefined
    flashcardScore?: number | undefined
    trigger?: string | undefined
  }): Promise<unknown> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/mastery/evidence`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('Failed to record mastery evidence')
    return (await res.json()) as unknown
  },
}
