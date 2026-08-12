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
    <div
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '36px 24px 64px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '40px',
      }}
    >
      {/* Airy Hero Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '24px',
          borderBottom: '1px solid rgb(var(--border-default) / 0.4)',
          flexWrap: 'wrap',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgb(var(--bg-brand-primary) / 0.12)',
              color: 'rgb(var(--text-brand))',
              fontWeight: 700,
              fontSize: '0.78rem',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              border: '1px solid rgb(var(--bg-brand-primary) / 0.25)',
              width: 'fit-content',
            }}
          >
            <Sparkles className="w-4 h-4" /> AI-Personalized Learning Curriculum
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: '2.25rem',
              fontWeight: 900,
              letterSpacing: '-0.03em',
              color: 'rgb(var(--text-primary))',
            }}
          >
            Your Learning Roadmaps
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '1rem',
              color: 'rgb(var(--text-secondary))',
              maxWidth: '600px',
              lineHeight: 1.6,
            }}
          >
            Human-verified, AI-orchestrated learning paths tailored to your exact pace and career
            goals.
          </p>
        </div>

        <Link to="/learn/new">
          <Button
            variant="primary"
            style={{
              borderRadius: '999px',
              padding: '14px 28px',
              fontWeight: 700,
              fontSize: '0.95rem',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 8px 24px -4px rgb(var(--bg-brand-primary) / 0.4)',
            }}
          >
            <Plus className="w-4 h-4" />
            New Goal & Roadmap
          </Button>
        </Link>
      </div>

      {/* Spacious Roadmaps Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '32px',
        }}
      >
        {roadmaps.map((r) => {
          const percent = Math.round((r.completedHours / (r.totalHours || 1)) * 100)
          const completedModules = r.modules.filter((m) => m.isCompleted).length

          return (
            <Card
              key={r.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '28px',
                padding: '36px 40px',
                borderRadius: '28px',
                background: 'rgb(var(--glass-tint) / var(--glass-alpha-2))',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgb(var(--glass-edge) / var(--glass-edge-alpha-soft))',
                boxShadow: '0 20px 50px -10px rgb(var(--glass-shadow) / 0.25)',
                transition:
                  'transform 240ms cubic-bezier(0.32, 0.72, 0, 1), border-color 240ms ease',
              }}
            >
              {/* Header block with domain badge & progress ring */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '24px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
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
                    {r.domain}
                  </span>
                  <h2
                    style={{
                      margin: '4px 0 0 0',
                      fontSize: '1.65rem',
                      fontWeight: 900,
                      letterSpacing: '-0.02em',
                      color: 'rgb(var(--text-primary))',
                    }}
                  >
                    {r.title}
                  </h2>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0,
                  }}
                >
                  <ProgressRing value={percent} size={84} strokeWidth={8} label="Completed" />
                </div>
              </div>

              {/* Spacious Stats Card Pill Box */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '28px',
                  padding: '18px 24px',
                  borderRadius: '20px',
                  background: 'rgb(var(--bg-sunken) / 0.55)',
                  border: '1px solid rgb(var(--border-default) / 0.4)',
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.925rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  <Clock className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
                  <span>{r.totalHours}h estimated</span>
                </div>

                <div
                  style={{
                    width: '1px',
                    height: '18px',
                    background: 'rgb(var(--border-default) / 0.5)',
                  }}
                />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.925rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-success))',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {completedModules}/{r.modules.length} modules complete
                  </span>
                </div>
              </div>

              {/* Card Action Buttons Footer */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '8px',
                  gap: '16px',
                }}
              >
                <Link to={`/learn/${r.id}`}>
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
                    }}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Continue Learning</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>

                <Link to={`/learn/${r.id}/skills`}>
                  <Button
                    variant="ghost"
                    style={{
                      borderRadius: '999px',
                      padding: '12px 20px',
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <Award className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
                    <span>Skill Tree</span>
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
