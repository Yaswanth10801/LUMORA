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
    <div className="space-y-10 max-w-6xl mx-auto py-8 px-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <Link to="/learn">
          <Button variant="ghost" style={{ borderRadius: '999px', padding: '8px 18px' }}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Roadmaps
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <Link to={`/learn/${roadmap.id}/item/item-3`}>
            <Button
              variant="primary"
              style={{ borderRadius: '999px', padding: '10px 22px', fontWeight: 700 }}
            >
              <PlayCircle className="w-4 h-4 mr-2" />
              Continue Next Lesson
            </Button>
          </Link>
        </div>
      </div>

      {/* Spacious Hero Card */}
      <Card
        className="p-8 space-y-6 rounded-3xl border"
        style={{
          background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
          backdropFilter: 'blur(24px)',
          boxShadow: '0 16px 48px -12px rgb(var(--glass-shadow) / 0.25)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-brand-primary/15 text-brand-primary border border-brand-primary/25">
              {roadmap.domain}
            </span>
            <h1 className="text-h1 font-extrabold tracking-tight mt-1">{roadmap.title}</h1>
            <p className="text-body-md text-secondary leading-relaxed">{roadmap.description}</p>
          </div>

          <div className="flex items-center gap-8 self-start md:self-center bg-surface/40 p-6 rounded-2xl border border-border/50">
            <ProgressRing value={percent} size={96} strokeWidth={8} label="Completed" />
            <div className="space-y-1.5 text-sm text-secondary">
              <div>
                <strong className="text-primary text-base">
                  {completedCount} of {totalCount}
                </strong>{' '}
                items completed
              </div>
              <div>
                <strong className="text-primary">{roadmap.totalHours}h</strong> total estimated
                study time
              </div>
              <div className="flex items-center gap-1.5 text-brand-primary font-semibold mt-3">
                <Sparkles className="w-4 h-4" /> Mastery Badge Progress
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Spacious Modules List */}
      <div className="space-y-8">
        <h2 className="text-h2 font-extrabold tracking-tight">Curriculum Modules</h2>

        {roadmap.modules.map((mod, modIdx) => (
          <Card key={mod.id} className="p-8 space-y-6 rounded-3xl border">
            <div className="flex items-start justify-between border-b border-border/40 pb-4">
              <div className="space-y-1">
                <h3 className="text-h2 font-bold">{mod.title}</h3>
                <p className="text-body-sm text-secondary">{mod.description}</p>
              </div>
              <span className="text-xs font-mono font-semibold px-3 py-1.5 rounded-full bg-surface border text-secondary">
                Module {modIdx + 1}
              </span>
            </div>

            <div className="space-y-3">
              {mod.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-5 rounded-2xl border transition-all duration-200 ${
                    item.isCurrent
                      ? 'border-brand-primary/60 bg-brand-primary/10 shadow-md'
                      : item.isCompleted
                        ? 'border-surface bg-surface/30'
                        : 'border-border/40 bg-canvas/30'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {item.isCompleted ? (
                      <CheckCircle2 className="w-6 h-6 text-success flex-shrink-0" />
                    ) : item.isCurrent ? (
                      <PlayCircle className="w-6 h-6 text-brand-primary flex-shrink-0 animate-pulse" />
                    ) : (
                      <Lock className="w-5 h-5 text-tertiary flex-shrink-0" />
                    )}
                    <div>
                      <h4 className="text-base font-bold text-primary">{item.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-secondary mt-1">
                        <span className="uppercase font-mono text-[11px] tracking-wide font-semibold text-brand-primary">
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
                      style={{ borderRadius: '999px', padding: '8px 20px', fontWeight: 600 }}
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
