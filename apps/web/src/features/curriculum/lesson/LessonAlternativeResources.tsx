import { Button } from '@lumora/ui'
import { ExternalLink, Search, Video } from 'lucide-react'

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
]

export function LessonAlternativeResources({
  resources = DEFAULT_RESOURCES,
  onSelectResource,
  onOpenSearchModal,
}: LessonAlternativeResourcesProps) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '16px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: '1.05rem',
              fontWeight: 800,
              color: 'rgb(var(--text-primary))',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Video className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
            <span>Alternative Ways to Learn This</span>
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'rgb(var(--text-secondary))' }}>
            Curated multimodal resources mapped by the Lumora Resource Retriever
          </p>
        </div>

        {onOpenSearchModal && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenSearchModal}
            style={{
              borderRadius: '10px',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search YouTube</span>
          </Button>
        )}
      </div>

      {/* Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '14px',
        }}
      >
        {resources.map((res) => (
          <div
            key={res.id}
            onClick={() => onSelectResource?.(res)}
            style={{
              padding: '18px 20px',
              borderRadius: '18px',
              border: '1px solid rgb(var(--border-subtle))',
              backgroundColor: 'rgb(var(--bg-surface))',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: '0 4px 16px rgb(var(--glass-shadow) / 0.08)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '0.725rem',
                    fontWeight: 700,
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
                  style={{
                    fontSize: '0.7rem',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontWeight: 800,
                    color: 'rgb(var(--text-success))',
                  }}
                >
                  {res.badge}
                </span>
              </div>

              <h3
                style={{
                  margin: 0,
                  fontSize: '0.9rem',
                  fontWeight: 800,
                  color: 'rgb(var(--text-primary))',
                  lineHeight: 1.35,
                }}
              >
                {res.title}
              </h3>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.8rem',
                  lineHeight: 1.5,
                  color: 'rgb(var(--text-secondary))',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {res.description}
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '8px',
                borderTop: '1px solid rgb(var(--border-subtle) / 0.6)',
                fontSize: '0.75rem',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              <span>By {res.author}</span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: 'rgb(var(--text-brand))',
                  fontWeight: 700,
                }}
              >
                Learn <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
