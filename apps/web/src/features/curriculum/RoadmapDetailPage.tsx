import { Button, Card, ProgressRing } from '@lumora/ui'
import { ArrowLeft, CheckCircle2, PlayCircle, Lock, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

interface ModuleItem {
  id: string
  title: string
  type: 'VIDEO' | 'READING' | 'EXERCISE'
  duration: string
  isCompleted: boolean
  isCurrent?: boolean
}

interface RoadmapModule {
  id: string
  title: string
  description: string
  items: ModuleItem[]
}

export function RoadmapDetailPage() {
  const { roadmapId } = useParams<{ roadmapId: string }>()

  const [roadmap] = useState({
    id: roadmapId ?? 'demo-roadmap-1',
    title: 'Backend Engineer 2026',
    domain: 'Backend Engineering',
    description:
      'Master modern backend infrastructure, distributed systems, networking protocols, database architecture, and NestJS APIs.',
    totalHours: 32.5,
    completedHours: 12.0,
    modules: [
      {
        id: 'mod-1',
        title: 'Module 1: Operating Systems & System Architecture',
        description: 'Process management, virtual memory, threads, IPC, and system calls.',
        items: [
          {
            id: 'item-1',
            title: 'Process vs Thread Execution & CPU Scheduling',
            type: 'VIDEO',
            duration: '18m',
            isCompleted: true,
          },
          {
            id: 'item-2',
            title: 'Virtual Memory, Page Tables & Swap Space',
            type: 'READING',
            duration: '12m',
            isCompleted: true,
          },
        ],
      },
      {
        id: 'mod-2',
        title: 'Module 2: Networking & Application Protocols',
        description: 'Deep dive into HTTP/1.1, HTTP/2 multiplexing, QUIC/HTTP/3, and TCP sockets.',
        items: [
          {
            id: 'item-3',
            title: 'HTTP/2 Multiplexing & Binary Framing',
            type: 'VIDEO',
            duration: '24m',
            isCompleted: false,
            isCurrent: true,
          },
          {
            id: 'item-4',
            title: 'TCP 3-Way Handshake & Socket Lifecycle',
            type: 'EXERCISE',
            duration: '20m',
            isCompleted: false,
          },
        ],
      },
      {
        id: 'mod-3',
        title: 'Module 3: Database Indexing & Storage Engines',
        description: 'B-Trees, LSM-Trees, WAL logs, transaction isolation, and query plans.',
        items: [
          {
            id: 'item-5',
            title: 'B-Tree vs Hash Indexing in PostgreSQL',
            type: 'VIDEO',
            duration: '30m',
            isCompleted: false,
          },
          {
            id: 'item-6',
            title: 'Write-Ahead Logging & Crash Recovery',
            type: 'READING',
            duration: '15m',
            isCompleted: false,
          },
        ],
      },
    ] as RoadmapModule[],
  })

  const completedCount = roadmap.modules.flatMap((m) => m.items).filter((i) => i.isCompleted).length
  const totalCount = roadmap.modules.flatMap((m) => m.items).length
  const percent = Math.round((completedCount / (totalCount || 1)) * 100)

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
        <Link to={`/learn/${roadmap.id}/item/item-3`}>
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
            <span>Continue Next Lesson</span>
          </Button>
        </Link>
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
              {mod.items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '18px 24px',
                    borderRadius: '20px',
                    border: item.isCurrent
                      ? '1px solid rgb(var(--bg-brand-primary) / 0.6)'
                      : item.isCompleted
                        ? '1px solid rgb(var(--border-default) / 0.3)'
                        : '1px solid rgb(var(--border-default) / 0.4)',
                    background: item.isCurrent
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
                    ) : item.isCurrent ? (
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
                        <span>{item.duration}</span>
                      </div>
                    </div>
                  </div>

                  <Link to={`/learn/${roadmap.id}/item/${item.id}`}>
                    <Button
                      variant={
                        item.isCurrent ? 'primary' : item.isCompleted ? 'secondary' : 'ghost'
                      }
                      style={{
                        borderRadius: '999px',
                        padding: '10px 22px',
                        fontWeight: 700,
                        fontSize: '0.875rem',
                      }}
                    >
                      {item.isCompleted ? 'Review' : item.isCurrent ? 'Start' : 'View'}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
