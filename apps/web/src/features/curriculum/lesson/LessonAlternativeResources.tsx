import { Button } from '@lumora/ui'
import { ExternalLink, Play, Search, Video } from 'lucide-react'
import type { AlternativeResourceItem } from './types'

export interface LessonAlternativeResourcesProps {
  resources?: AlternativeResourceItem[]
  onSelectResource?: (res: AlternativeResourceItem) => void
  onOpenSearchModal?: () => void
}

const DEFAULT_RESOURCES: AlternativeResourceItem[] = [
  {
    id: 'res-1',
    title: 'HTTP/2 & Multiplexing Visual Deep Dive',
    platform: 'YouTube',
    duration: '12 min',
    author: 'Fireship',
    url: 'https://www.youtube.com/watch?v=UMwQjFzTQXw',
    badge: '92% Concept Match',
    coverage: 92,
    description:
      'Fast-paced architectural breakdown of binary framing and multiplexed TCP streams.',
  },
  {
    id: 'res-2',
    title: 'Web Protocols & Transport Layer Fundamentals',
    platform: 'Coursera',
    duration: '45 min',
    author: 'Stanford Online',
    url: 'https://www.coursera.org',
    badge: 'Academic Deep Dive',
    coverage: 88,
    description:
      'Comprehensive network layer analysis comparing TCP head-of-line blocking with UDP/QUIC.',
  },
]

export function LessonAlternativeResources({
  resources = DEFAULT_RESOURCES,
  onSelectResource,
  onOpenSearchModal,
}: LessonAlternativeResourcesProps) {
  return (
    <section className="space-y-4 pt-4">
      <div className="flex items-center justify-between">
        <div>
          <h2
            className="text-base font-bold tracking-tight flex items-center gap-2"
            style={{ color: 'rgb(var(--text-primary))' }}
          >
            <Video className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
            <span>Alternative Ways to Learn This</span>
          </h2>
          <p className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
            Curated multimodal resources mapped by the Lumora Retriever
          </p>
        </div>

        {onOpenSearchModal && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenSearchModal}
            className="rounded-xl text-xs font-semibold flex items-center gap-1.5"
            style={{ color: 'rgb(var(--text-secondary))' }}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search More Videos</span>
          </Button>
        )}
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {resources.map((res) => (
          <div
            key={res.id}
            className="p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all hover:scale-[1.01]"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
            }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className="px-2 py-0.5 rounded-md font-semibold"
                  style={{
                    backgroundColor:
                      res.platform === 'YouTube'
                        ? 'rgb(var(--bg-danger-subtle))'
                        : 'rgb(var(--bg-brand-subtle))',
                    color:
                      res.platform === 'YouTube'
                        ? 'rgb(var(--text-danger))'
                        : 'rgb(var(--text-brand))',
                  }}
                >
                  {res.platform} • {res.duration}
                </span>

                <span
                  className="text-[10px] font-mono font-bold"
                  style={{ color: 'rgb(var(--text-success))' }}
                >
                  {res.badge}
                </span>
              </div>

              <h3
                className="text-xs font-bold leading-snug"
                style={{ color: 'rgb(var(--text-primary))' }}
              >
                {res.title}
              </h3>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'rgb(var(--text-secondary))' }}
              >
                {res.description}
              </p>
            </div>

            <div
              className="flex items-center justify-between pt-1 border-t"
              style={{ borderColor: 'rgb(var(--border-subtle))' }}
            >
              <span className="text-[11px]" style={{ color: 'rgb(var(--text-tertiary))' }}>
                by {res.author}
              </span>

              {onSelectResource ? (
                <button
                  type="button"
                  onClick={() => onSelectResource(res)}
                  className="text-xs font-semibold flex items-center gap-1 transition-colors hover:underline"
                  style={{ color: 'rgb(var(--text-brand))' }}
                >
                  <span>Switch Video</span>
                  <Play className="w-3 h-3 fill-current" />
                </button>
              ) : (
                <a
                  href={res.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold flex items-center gap-1 transition-colors hover:underline"
                  style={{ color: 'rgb(var(--text-brand))' }}
                >
                  <span>Open Resource</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
