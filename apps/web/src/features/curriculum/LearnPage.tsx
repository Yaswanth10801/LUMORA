import { Button, Card } from '@lumora/ui'
import { Award, BookOpen, CheckCircle2, Clock, Plus } from 'lucide-react'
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
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-h2">Your Learning Roadmaps</h1>
          <p className="text-body-sm">
            Human-verified curricula, personalized for your goals and pace.
          </p>
        </div>
        <Link to="/learn/new">
          <Button variant="primary">
            <Plus className="w-4 h-4 mr-2" />
            New Goal & Roadmap
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {roadmaps.map((r) => {
          const percent = Math.round((r.completedHours / (r.totalHours || 1)) * 100)
          return (
            <Card key={r.id} className="p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs uppercase tracking-wider font-semibold">{r.domain}</span>
                  <h3 className="text-h3 mt-1">{r.title}</h3>
                </div>
                <div className="w-12 h-12 rounded-full border-4 flex items-center justify-center text-xs font-bold">
                  {percent}%
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {r.totalHours}h estimated
                </span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {r.modules.filter((m) => m.isCompleted).length}/{r.modules.length} modules
                </span>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <Link to={`/learn/${r.id}`}>
                  <Button variant="secondary" size="sm">
                    <BookOpen className="w-4 h-4 mr-2" />
                    Continue Learning
                  </Button>
                </Link>
                <Link to={`/learn/${r.id}/skills`}>
                  <Button variant="ghost" size="sm">
                    <Award className="w-4 h-4 mr-1" />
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
