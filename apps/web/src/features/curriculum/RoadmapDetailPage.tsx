import { Button, Card, ProgressRing } from '@lumora/ui'
import { ArrowLeft, Award, CheckCircle2, PlayCircle, Lock } from 'lucide-react'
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
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <Link to="/learn">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Roadmaps
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <Link to={`/learn/${roadmap.id}/item/item-3`}>
            <Button variant="primary" size="sm">
              <PlayCircle className="w-4 h-4 mr-2" />
              Continue Lesson
            </Button>
          </Link>
        </div>
      </div>

      {/* Roadmap Hero Card */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-primary">
              {roadmap.domain}
            </span>
            <h1 className="text-h2">{roadmap.title}</h1>
            <p className="text-body-sm text-secondary">{roadmap.description}</p>
          </div>

          <div className="flex items-center gap-6 self-start md:self-center">
            <ProgressRing value={percent} size={90} strokeWidth={8} label="Completed" />
            <div className="space-y-1 text-xs text-secondary">
              <div>
                <strong>
                  {completedCount} of {totalCount}
                </strong>{' '}
                items complete
              </div>
              <div>
                <strong>{roadmap.totalHours}h</strong> total estimated time
              </div>
              <div className="flex items-center gap-1 text-brand-primary font-semibold mt-2">
                <Award className="w-4 h-4" /> Skill Badge Progress
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Modules List */}
      <div className="space-y-6">
        <h2 className="text-h3">Curriculum Modules</h2>

        {roadmap.modules.map((mod, modIdx) => (
          <Card key={mod.id} className="p-6 space-y-4">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-h3">{mod.title}</h3>
                <p className="text-body-xs text-secondary mt-0.5">{mod.description}</p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-surface border text-secondary">
                Module {modIdx + 1}
              </span>
            </div>

            <div className="space-y-2">
              {mod.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                    item.isCurrent
                      ? 'border-brand-primary bg-brand-primary/10 shadow-sm'
                      : item.isCompleted
                        ? 'border-surface bg-surface/40'
                        : 'border-border bg-canvas/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {item.isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0" />
                    ) : item.isCurrent ? (
                      <PlayCircle className="w-5 h-5 text-brand-primary flex-shrink-0 animate-pulse" />
                    ) : (
                      <Lock className="w-4 h-4 text-tertiary flex-shrink-0" />
                    )}
                    <div>
                      <h4 className="text-sm font-semibold text-primary">{item.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-secondary mt-0.5">
                        <span className="uppercase font-mono text-[10px] tracking-wide">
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
                      size="sm"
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
