import { Button, Card, ProgressRing } from '@lumora/ui'
import { BookOpen, CheckCircle2, Clock, Plus, Sparkles, Award, ArrowRight } from 'lucide-react'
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
    <div className="space-y-10 max-w-6xl mx-auto py-8 px-6">
      {/* Airy Hero Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-4 border-b border-border/40">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-primary/10 text-brand-primary font-semibold text-xs uppercase tracking-wider border border-brand-primary/20">
            <Sparkles className="w-3.5 h-3.5" /> AI Personalised Curricula
          </div>
          <h1 className="text-h1 font-extrabold tracking-tight">Your Learning Roadmaps</h1>
          <p className="text-body-md text-secondary max-w-xl">
            Human-verified, AI-orchestrated learning paths tailored to your exact pace and career
            goals.
          </p>
        </div>
        <Link to="/learn/new">
          <Button
            variant="primary"
            style={{
              borderRadius: '999px',
              padding: '12px 24px',
              fontWeight: 700,
              fontSize: '0.95rem',
            }}
          >
            <Plus className="w-4 h-4 mr-2" />
            New Goal & Roadmap
          </Button>
        </Link>
      </div>

      {/* Spacious Roadmaps Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {roadmaps.map((r) => {
          const percent = Math.round((r.completedHours / (r.totalHours || 1)) * 100)
          return (
            <Card
              key={r.id}
              className="p-8 space-y-6 rounded-3xl border transition-all duration-300 hover:border-brand-primary/60 hover:shadow-2xl"
              style={{
                background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
                backdropFilter: 'blur(24px)',
                boxShadow: '0 12px 40px -10px rgb(var(--glass-shadow) / 0.2)',
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <span className="text-xs uppercase tracking-wider font-bold px-3 py-1 rounded-full bg-brand-primary/15 text-brand-primary border border-brand-primary/25">
                    {r.domain}
                  </span>
                  <h2 className="text-h2 font-extrabold tracking-tight mt-2">{r.title}</h2>
                </div>
                <div className="flex-shrink-0">
                  <ProgressRing value={percent} size={76} strokeWidth={7} label="Completed" />
                </div>
              </div>

              <div className="flex items-center gap-6 text-sm text-secondary border-y py-4 border-border/40">
                <span className="flex items-center gap-2 font-medium">
                  <Clock className="w-4 h-4 text-brand-primary" />
                  {r.totalHours}h estimated
                </span>
                <span className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  {r.modules.filter((m) => m.isCompleted).length}/{r.modules.length} modules
                  complete
                </span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Link to={`/learn/${r.id}`}>
                  <Button
                    variant="primary"
                    style={{ borderRadius: '999px', padding: '10px 22px', fontWeight: 600 }}
                  >
                    <BookOpen className="w-4 h-4 mr-2" />
                    Continue Learning
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
                <Link to={`/learn/${r.id}/skills`}>
                  <Button variant="ghost" style={{ borderRadius: '999px', padding: '10px 18px' }}>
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
