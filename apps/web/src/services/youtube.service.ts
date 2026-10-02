const API_BASE = 'http://localhost:3001/api/v1'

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
      const res = await fetch(
        `${API_BASE}/content/youtube/search?q=${encodeURIComponent(query)}&maxResults=${String(maxResults)}`,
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
      console.warn('[YouTubeApiService] Falling back to default suggestions', err)
      return {
        items: [
          {
            id: 'UMwQjFzTQXw',
            title: 'HTTP/1 to HTTP/2 to HTTP/3 - Web Protocols Explained',
            description:
              'A deep dive into HTTP/1.1 pipelining, HTTP/2 multiplexed streams, and HTTP/3 QUIC transport.',
            thumbnailUrl: 'https://i.ytimg.com/vi/UMwQjFzTQXw/hqdefault.jpg',
            channelTitle: 'ByteByteGo',
            publishedAt: '2023-08-15T00:00:00Z',
            durationSec: 642,
            viewCount: 420000,
            embeddable: true,
          },
          {
            id: '72snF-a3kF8',
            title: 'HTTP/2 in 100 Seconds',
            description:
              'Why HTTP/2 changes modern web architectures and eliminates asset bundling hacks.',
            thumbnailUrl: 'https://i.ytimg.com/vi/72snF-a3kF8/hqdefault.jpg',
            channelTitle: 'Fireship',
            publishedAt: '2022-04-10T00:00:00Z',
            durationSec: 135,
            viewCount: 680000,
            embeddable: true,
          },
          {
            id: 'a-sBpeUXu4c',
            title: 'Computer Networks - Application Layer & HTTP Protocols',
            description:
              'Complete university-grade walkthrough of socket programming, HTTP request headers, and TLS handshake.',
            thumbnailUrl: 'https://i.ytimg.com/vi/a-sBpeUXu4c/hqdefault.jpg',
            channelTitle: 'freeCodeCamp.org',
            publishedAt: '2021-03-20T00:00:00Z',
            durationSec: 2840,
            viewCount: 910000,
            embeddable: true,
          },
        ],
        source: 'mock',
        totalResults: 3,
      }
    }
  },
}
