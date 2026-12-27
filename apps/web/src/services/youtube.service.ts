import { resolveTopicVideo } from '../features/curriculum/topicVideos'
import { API_BASE, getAuthHeaders } from '../lib/apiBase'

export interface YouTubeSearchResultItem {
  id: string
  title: string
  description: string
  thumbnailUrl: string
  channelTitle: string
  publishedAt: string
  durationSec?: number | undefined
  viewCount?: number | undefined
  embeddable?: boolean | undefined
}

export interface YouTubeSearchResponse {
  items: YouTubeSearchResultItem[]
  source: 'live' | 'cache' | 'mock'
  totalResults?: number
}

interface RawYouTubeItem {
  id?: string
  title?: string
  description?: string
  thumbnailUrl?: string
  channelTitle?: string
  channelName?: string
  publishedAt?: string
  durationSeconds?: number
  durationSec?: number
  viewCount?: number
  embeddable?: boolean
}

export const youtubeApiService = {
  async search(query: string, maxResults = 8): Promise<YouTubeSearchResponse> {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(
        `${API_BASE}/content/youtube/search?q=${encodeURIComponent(query)}&maxResults=${String(maxResults)}`,
        { headers },
      )
      if (!res.ok) {
        throw new Error(`YouTube search returned status ${String(res.status)}`)
      }
      const json = (await res.json()) as {
        data?: unknown[]
        items?: unknown[]
        source?: 'live' | 'cache' | 'mock'
      }
      const rawList = (
        Array.isArray(json) ? json : (json.data ?? json.items ?? [])
      ) as RawYouTubeItem[]
      const items: YouTubeSearchResultItem[] = rawList.map((item) => ({
        id: item.id ?? '',
        title: item.title ?? '',
        description: item.description ?? '',
        thumbnailUrl: item.thumbnailUrl ?? '',
        channelTitle: item.channelTitle ?? item.channelName ?? 'YouTube Creator',
        publishedAt: item.publishedAt ?? '',
        durationSec: item.durationSeconds ?? item.durationSec,
        viewCount: item.viewCount,
        embeddable: item.embeddable !== false,
      }))
      return {
        items,
        source: json.source ?? 'live',
        totalResults: items.length,
      }
    } catch (err) {
      console.warn('[YouTubeApiService] Falling back to topic-specific suggestions', err)
      const suggestions = [1, 2, 3, 4].map((idx) => {
        const vid = resolveTopicVideo(query, idx)
        return {
          id: vid.id,
          title: vid.title,
          description: `Comprehensive educational tutorial covering ${query} by ${vid.channel}.`,
          thumbnailUrl: vid.thumbnailUrl,
          channelTitle: vid.channel,
          publishedAt: '2024-01-01T00:00:00Z',
          durationSec: vid.durationSec,
          viewCount: 450000 + idx * 80000,
          embeddable: true,
        }
      })
      return {
        items: suggestions,
        source: 'mock',
        totalResults: suggestions.length,
      }
    }
  },
}
