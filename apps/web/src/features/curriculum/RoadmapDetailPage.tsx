import { Button, Card, ProgressRing } from '@lumora/ui'
import { ArrowLeft, CheckCircle2, PlayCircle, Lock, Sparkles, Compass } from 'lucide-react'
import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { roadmapService, CANONICAL_BACKEND_ROADMAP } from '../../services/roadmap.service'
import { ApiRoadmap } from './roadmap/roadmapAdapter'

export function RoadmapDetailPage() {
  const { roadmapId } = useParams<{ roadmapId: string }>()
  const [roadmap, setRoadmap] = useState<ApiRoadmap>(CANONICAL_BACKEND_ROADMAP)

  useEffect(() => {
    const targetId = roadmapId || roadmapService.getActiveRoadmapId() || 'demo-roadmap-1'
    void roadmapService.getRoadmap(targetId).then((rm) => {
      setRoadmap(rm)
      roadmapService.setActiveRoadmapId(rm.id)
    })
  }, [roadmapId])

  const modules = roadmap.modules || []
  const allItems = modules.flatMap((m) => m.items || [])
  const completedCount = allItems.filter((i) => i.isCompleted).length
  const totalCount = allItems.length
  const percent =
    totalCount > 0
      ? Math.round((completedCount / totalCount) * 100)
      : roadmap.status === 'COMPLETED'
        ? 100
        : 0

  // Find first current/incomplete item for Continue button
  const currentItem = allItems.find((i) => !i.isCompleted) || allItems[0]

  return (
    <div
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '36px 24px 64px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '36px',
      }}
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '20px',
        }}
      >
        <Link to="/learn">
          <Button
            variant="ghost"
            style={{
              borderRadius: '999px',
              padding: '10px 22px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.9rem',
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Roadmaps</span>
          </Button>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link to={`/skills?roadmapId=${roadmap.id}`}>
            <Button
              variant="secondary"
              style={{
                borderRadius: '999px',
                padding: '12px 22px',
                fontWeight: 700,
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Compass className="w-4 h-4 text-brand" />
              <span>Interactive Skill Graph</span>
            </Button>
          </Link>
          {currentItem && (
            <Link to={`/learn/${roadmap.id}/item/${currentItem.id || 'item-1'}`}>
              <Button
                variant="primary"
                style={{
                  borderRadius: '999px',
                  padding: '12px 26px',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.4)',
                }}
              >
                <PlayCircle className="w-4 h-4" />
                <span>Continue Learning</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Spacious Hero Card */}
      <Card
        style={{
          padding: '40px',
          borderRadius: '28px',
          background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
          boxShadow: '0 20px 50px -10px rgb(var(--glass-shadow) / 0.25)',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '32px',
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              flex: 1,
              minWidth: '320px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.75rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '4px 14px',
                borderRadius: '999px',
                background: 'rgb(var(--bg-brand-primary) / 0.15)',
                color: 'rgb(var(--text-brand))',
                border: '1px solid rgb(var(--bg-brand-primary) / 0.25)',
                width: 'fit-content',
              }}
            >
              {roadmap.domain}
            </span>
            <h1
              style={{
                margin: '4px 0 0 0',
                fontSize: '2.25rem',
                fontWeight: 900,
                letterSpacing: '-0.03em',
                color: 'rgb(var(--text-primary))',
              }}
            >
              {roadmap.title}
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: '1rem',
                color: 'rgb(var(--text-secondary))',
                lineHeight: 1.6,
                maxWidth: '640px',
              }}
            >
              {roadmap.description}
            </p>
          </div>

          {/* Progress Ring Box */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              padding: '24px 32px',
              borderRadius: '24px',
              background: 'rgb(var(--bg-sunken) / 0.55)',
              border: '1px solid rgb(var(--border-default) / 0.4)',
              flexShrink: 0,
            }}
          >
            <ProgressRing value={percent} size={96} strokeWidth={8} label="Completed" />
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '0.9rem',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              <div>
                <strong
                  style={{
                    color: 'rgb(var(--text-primary))',
                    fontSize: '1.05rem',
                    fontWeight: 800,
                  }}
                >
                  {completedCount} of {totalCount}
                </strong>{' '}
                items completed
              </div>
              <div>
                <strong style={{ color: 'rgb(var(--text-primary))', fontWeight: 700 }}>
                  {roadmap.totalHours}h
                </strong>{' '}
                total estimated study time
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'rgb(var(--text-brand))',
                  fontWeight: 700,
                  marginTop: '6px',
                }}
              >
                <Sparkles className="w-4 h-4" /> Mastery Badge Progress
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Spacious Curriculum Modules List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <h2
          style={{
            margin: 0,
            fontSize: '1.5rem',
            fontWeight: 800,
            color: 'rgb(var(--text-primary))',
          }}
        >
          Curriculum Modules
        </h2>

        {roadmap.modules.map((mod, modIdx) => (
          <Card
            key={mod.id}
            style={{
              padding: '36px 40px',
              borderRadius: '28px',
              background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
              boxShadow: '0 16px 48px -10px rgb(var(--glass-shadow) / 0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: '24px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                paddingBottom: '16px',
                borderBottom: '1px solid rgb(var(--border-default) / 0.4)',
                gap: '16px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.35rem',
                    fontWeight: 800,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  {mod.title}
                </h3>
                <p style={{ margin: 0, fontSize: '0.925rem', color: 'rgb(var(--text-secondary))' }}>
                  {mod.description}
                </p>
              </div>
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  background: 'rgb(var(--bg-sunken))',
                  border: '1px solid rgb(var(--border-default) / 0.5)',
                  color: 'rgb(var(--text-secondary))',
                  flexShrink: 0,
                }}
              >
                Module {modIdx + 1}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {(mod.items || []).map((item, itemIdx) => {
                const isCurrent =
                  item.isCurrent ??
                  (!item.isCompleted &&
                    (itemIdx === 0 || (mod.items || [])[itemIdx - 1]?.isCompleted))
                const itemId = item.id || `item-${itemIdx + 1}`

                return (
                  <div
                    key={itemId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '18px 24px',
                      borderRadius: '20px',
                      border: isCurrent
                        ? '1px solid rgb(var(--bg-brand-primary) / 0.6)'
                        : item.isCompleted
                          ? '1px solid rgb(var(--border-default) / 0.3)'
                          : '1px solid rgb(var(--border-default) / 0.4)',
                      background: isCurrent
                        ? 'rgb(var(--bg-brand-primary) / 0.12)'
                        : item.isCompleted
                          ? 'rgb(var(--bg-surface) / 0.4)'
                          : 'rgb(var(--bg-canvas) / 0.4)',
                      gap: '20px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      {item.isCompleted ? (
                        <CheckCircle2
                          className="w-6 h-6 flex-shrink-0"
                          style={{ color: 'rgb(var(--text-success))' }}
                        />
                      ) : isCurrent ? (
                        <PlayCircle
                          className="w-6 h-6 flex-shrink-0 animate-pulse"
                          style={{ color: 'rgb(var(--text-brand))' }}
                        />
                      ) : (
                        <Lock
                          className="w-5 h-5 flex-shrink-0"
                          style={{ color: 'rgb(var(--text-tertiary))' }}
                        />
                      )}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <h4
                          style={{
                            margin: 0,
                            fontSize: '1rem',
                            fontWeight: 800,
                            color: 'rgb(var(--text-primary))',
                          }}
                        >
                          {item.title}
                        </h4>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '0.8rem',
                            color: 'rgb(var(--text-secondary))',
                          }}
                        >
                          <span
                            style={{
                              textTransform: 'uppercase',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.725rem',
                              fontWeight: 700,
                              color: 'rgb(var(--text-brand))',
                            }}
                          >
                            {item.type}
                          </span>
                          <span>•</span>
                          <span>{item.duration || `${item.estMinutes || 15}m`}</span>
                        </div>
                      </div>
                    </div>

                    <Link to={`/learn/${roadmap.id}/item/${itemId}`}>
                      <Button
                        variant={isCurrent ? 'primary' : item.isCompleted ? 'secondary' : 'ghost'}
                        style={{
                          borderRadius: '999px',
                          padding: '10px 22px',
                          fontWeight: 700,
                          fontSize: '0.875rem',
                        }}
                      >
                        {item.isCompleted ? 'Review' : isCurrent ? 'Start' : 'View'}
                      </Button>
                    </Link>
                  </div>
                )
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
