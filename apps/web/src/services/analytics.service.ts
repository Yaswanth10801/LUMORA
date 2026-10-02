import { supabase } from '../lib/supabase'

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
  projectedFinishDate: string | null
  estimatedWeeksRemaining: number | null
  projectionBasis: string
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

const API_BASE = '/api/v1'

async function getHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (supabase) {
    const { data } = await supabase.auth.getSession()
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`
    }
  }
  return headers
}

export const analyticsService = {
  async getDashboard(): Promise<DashboardData> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/dashboard`, { headers })
    if (!res.ok) throw new Error('Failed to fetch dashboard analytics')
    return (await res.json()) as DashboardData
  },

  async getHeatmap(days = 365): Promise<HeatmapDay[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/heatmap?days=${days}`, { headers })
    if (!res.ok) throw new Error('Failed to fetch study heatmap')
    return (await res.json()) as HeatmapDay[]
  },

  async getMasteries(): Promise<SkillMasteryItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/mastery`, { headers })
    if (!res.ok) throw new Error('Failed to fetch skill masteries')
    return (await res.json()) as SkillMasteryItem[]
  },

  async getWeakTopics(limit = 5): Promise<WeakTopicItem[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/weak-topics?limit=${limit}`, { headers })
    if (!res.ok) throw new Error('Failed to fetch weak topics')
    return (await res.json()) as WeakTopicItem[]
  },

  async getRetentionCurve(): Promise<RetentionPoint[]> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/retention-curve`, { headers })
    if (!res.ok) throw new Error('Failed to fetch retention curve')
    return (await res.json()) as RetentionPoint[]
  },

  async getWeeklyReport(): Promise<WeeklyReportData> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/weekly-report`, { headers })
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
  }): Promise<any> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/analytics/mastery/evidence`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('Failed to record mastery evidence')
    return await res.json()
  },
}
