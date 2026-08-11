export interface SearchKnowledgeParams {
  query: string
  scope?: {
    resourceId?: string
    learningItemId?: string
    roadmapId?: string
  }
  limit?: number
}

export interface HybridSearchResultItem {
  chunkId: string
  resourceId: string
  startSec: number
  endSec: number
  content: string
  score: number
  sourceTitle?: string
}

export interface IndexingStatusResult {
  resourceId: string
  isIndexed: boolean
  chunkCount: number
}

const API_BASE = '/api/v1'

export const knowledgeService = {
  async search(params: SearchKnowledgeParams): Promise<HybridSearchResultItem[]> {
    const res = await fetch(`${API_BASE}/knowledge/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    if (!res.ok) throw new Error('Search failed')
    return (await res.json()) as HybridSearchResultItem[]
  },

  async getStatus(resourceId: string): Promise<IndexingStatusResult> {
    const res = await fetch(`${API_BASE}/knowledge/status/${resourceId}`)
    if (!res.ok) throw new Error('Failed to get indexing status')
    return (await res.json()) as IndexingStatusResult
  },

  async reindex(resourceId: string): Promise<{ createdCount: number }> {
    const res = await fetch(`${API_BASE}/knowledge/admin/reindex`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceId }),
    })
    if (!res.ok) throw new Error('Failed to reindex resource')
    return (await res.json()) as { createdCount: number }
  },
}
