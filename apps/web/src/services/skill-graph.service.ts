import { supabase } from '../lib/supabase'

export interface GraphSkillNode {
  id: string
  slug: string
  name: string
  description: string
  domain: string
  subject: string
  skillType: string
  difficulty: number
  estimatedMinutes: number
  learningObjectives: string[]
  prerequisites: string[]
  dependents: string[]
}

export type SkillMasteryStatus =
  | 'UNKNOWN'
  | 'LOCKED'
  | 'AVAILABLE'
  | 'LEARNING'
  | 'DEVELOPING'
  | 'PROFICIENT'
  | 'MASTERED'
  | 'REVIEW_DUE'

export interface PersonalizedSkillNode extends GraphSkillNode {
  mastery: number
  confidence: number
  status: SkillMasteryStatus
  isUnlocked: boolean
  isRecommended: boolean
  missingPrerequisites: string[]
  exposureCount: number
  successCount: number
  failureCount: number
  lastStudiedAt: string | null
}

export interface GraphEdgeItem {
  id?: string
  source: string
  target: string
  relationshipType: string
  strength: number
}

export interface SkillGraphPayload {
  domain?: string
  nodes: GraphSkillNode[]
  edges: GraphEdgeItem[]
}

export interface PersonalizedGraphPayload {
  domain?: string
  nodes: PersonalizedSkillNode[]
  edges: GraphEdgeItem[]
  stats: {
    totalSkills: number
    masteredCount: number
    availableCount: number
    lockedCount: number
    learningCount: number
    overallMasteryPct: number
  }
  nextRecommendedSkill: PersonalizedSkillNode | null
}

export interface MappedResourceItem {
  id: string
  title: string
  url: string
  thumbnailUrl: string | null
  channelName: string | null
  durationSeconds: number
  viewCount: number
  coverageScore: number
  confidenceScore: number
  evidence: string
}

const API_BASE = '/api/v1'

async function getHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession()
      if (data.session?.access_token) {
        headers.Authorization = `Bearer ${data.session.access_token}`
      }
    } catch {
      // Fallback if supabase session call fails
    }
  }
  return headers
}

export const skillGraphService = {
  async getGlobalGraph(domain?: string): Promise<SkillGraphPayload> {
    const headers = await getHeaders()
    const query = domain ? `?domain=${encodeURIComponent(domain)}` : ''
    const res = await fetch(`${API_BASE}/curriculum/skills/graph${query}`, { headers })
    if (!res.ok) {
      throw new Error(`Failed to fetch global skill graph: ${res.statusText}`)
    }
    return (await res.json()) as SkillGraphPayload
  },

  async getPersonalizedGraph(domain?: string): Promise<PersonalizedGraphPayload> {
    const headers = await getHeaders()
    const query = domain ? `?domain=${encodeURIComponent(domain)}` : ''
    const res = await fetch(`${API_BASE}/curriculum/skills/personalized${query}`, { headers })
    if (!res.ok) {
      throw new Error(`Failed to fetch personalized skill graph: ${res.statusText}`)
    }
    return (await res.json()) as PersonalizedGraphPayload
  },

  async generateGraph(params: {
    goal: string
    targetLevel?: string | undefined
    domain?: string | undefined
  }): Promise<{ message: string; skillCount: number; relationshipCount: number }> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/curriculum/skills/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }))
      throw new Error(err.message || 'Failed to generate AI skill graph')
    }
    return (await res.json()) as { message: string; skillCount: number; relationshipCount: number }
  },

  async updateMastery(
    skillSlug: string,
    isCorrect: boolean,
    confidence = 0.8,
  ): Promise<{
    mastery: number
    status: SkillMasteryStatus
    message?: string
    newlyUnlockedSkills?: string[]
  }> {
    const headers = await getHeaders()
    const res = await fetch(
      `${API_BASE}/curriculum/skills/${encodeURIComponent(skillSlug)}/mastery`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ isSuccess: isCorrect, scorePct: isCorrect ? 90 : 40, confidence }),
      },
    )
    if (!res.ok) {
      throw new Error(`Failed to update mastery: ${res.statusText}`)
    }
    return (await res.json()) as {
      mastery: number
      status: SkillMasteryStatus
      message?: string
      newlyUnlockedSkills?: string[]
    }
  },

  async createRelationship(
    source: string,
    target: string,
    relationshipType = 'PREREQUISITE',
  ): Promise<{ success: boolean; relationshipId: string; source: string; target: string }> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/curriculum/skills/relationships`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ source, target, relationshipType }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }))
      throw new Error(
        err.error?.message || err.message || 'Failed to create prerequisite connection',
      )
    }
    return (await res.json()) as {
      success: boolean
      relationshipId: string
      source: string
      target: string
    }
  },

  async deleteRelationship(params: {
    id?: string
    source?: string
    target?: string
  }): Promise<{ success: boolean }> {
    const headers = await getHeaders()
    const res = await fetch(`${API_BASE}/curriculum/skills/relationships`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify(params),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }))
      throw new Error(err.error?.message || err.message || 'Failed to remove dependency')
    }
    return (await res.json()) as { success: boolean }
  },

  async getSkillResources(skillSlug: string): Promise<MappedResourceItem[]> {
    const headers = await getHeaders()
    const res = await fetch(
      `${API_BASE}/curriculum/skills/${encodeURIComponent(skillSlug)}/resources`,
      {
        headers,
      },
    )
    if (!res.ok) {
      throw new Error(`Failed to fetch resources for skill: ${res.statusText}`)
    }
    return (await res.json()) as MappedResourceItem[]
  },
}
