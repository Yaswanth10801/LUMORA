import { Button, Card, ProgressRing } from '@lumora/ui'
import { BookOpen, CheckCircle2, Clock, Plus, Sparkles, Award } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

interface RoadmapModuleSummary {
  id: string
  title: string
  isCompleted: boolean
  items: { id: string; isCompleted: boolean }[]
}

interface RoadmapSummary {
  id: string
  title: string
  domain: string
  status: string
  totalHours: number
  completedHours: number
  modules: RoadmapModuleSummary[]
}

export function LearnPage() {
  const [roadmaps] = useState<RoadmapSummary[]>([
    {
      id: 'demo-roadmap-1',
      title: 'Backend Engineer 2026',
      domain: 'Backend Engineering',
      status: 'ACTIVE',
      totalHours: 32.5,
      completedHours: 12.0,
      modules: [
        {
          id: 'm1',
          title: 'Computer Science & Operating System Fundamentals',
          isCompleted: true,
          items: [{ id: 'i1', isCompleted: true }],
        },
        {
          id: 'm2',
          title: 'Networking & Application Protocols',
          isCompleted: false,
          items: [{ id: 'i2', isCompleted: false }],
        },
      ],
    },
  ])

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-6">
      {/* Hero Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-brand-primary font-semibold text-xs uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" /> AI Personalised Curricula
          </div>
          <h1 className="text-h2 font-extrabold tracking-tight">Your Learning Roadmaps</h1>
          <p className="text-body-sm text-secondary mt-1">
            Human-verified curricula, personalized for your goals and pace.
          </p>
        </div>
        <Link to="/learn/new">
          <Button variant="primary" style={{ borderRadius: '999px', padding: '10px 20px' }}>
            <Plus className="w-4 h-4 mr-2" />
            New Goal & Roadmap
          </Button>
        </Link>
      </div>

      {/* Roadmaps Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {roadmaps.map((r) => {
          const percent = Math.round((r.completedHours / (r.totalHours || 1)) * 100)
          return (
            <Card
              key={r.id}
              className="p-6 space-y-6 rounded-2xl border transition-all duration-300 hover:border-brand-primary/50 hover:shadow-xl"
              style={{
                background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
                backdropFilter: 'blur(20px)',
              }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs uppercase tracking-wider font-semibold px-3 py-1 rounded-full bg-brand-primary/10 text-brand-primary border border-brand-primary/20">
                    {r.domain}
                  </span>
                  <h3 className="text-h3 mt-3 font-bold">{r.title}</h3>
                </div>
                <ProgressRing value={percent} size={64} strokeWidth={6} label="Completed" />
              </div>

              <div className="flex items-center gap-4 text-xs text-secondary border-y py-3">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-4 h-4 text-brand-primary" />
                  {r.totalHours}h estimated
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  {r.modules.filter((m) => m.isCompleted).length}/{r.modules.length} modules
                  complete
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <Link to={`/learn/${r.id}`}>
                  <Button variant="primary" size="sm" style={{ borderRadius: '999px' }}>
                    <BookOpen className="w-4 h-4 mr-2" />
                    Continue Learning
                  </Button>
                </Link>
                <Link to={`/learn/${r.id}/skills`}>
                  <Button variant="ghost" size="sm" style={{ borderRadius: '999px' }}>
                    <Award className="w-4 h-4 mr-1 text-brand-primary" />
                    Skill Tree
                  </Button>
                </Link>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
