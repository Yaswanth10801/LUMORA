import { Button } from '@lumora/ui'
import { ArrowRight, CheckCircle2, GitFork, Lock, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

import type { LessonSkillItem } from './types'

export interface LessonSkillSectionProps {
  skills?: LessonSkillItem[]
  roadmapId?: string
}

const DEFAULT_SKILLS: LessonSkillItem[] = [
  {
    id: 's-http',
    name: 'HTTP Basics',
    status: 'PROFICIENT',
    mastery: 78,
    levelLabel: 'Proficient',
  },
  {
    id: 's-multiplex',
    name: 'Binary Multiplexing',
    status: 'LEARNING',
    mastery: 51,
    levelLabel: 'Developing',
  },
  {
    id: 's-quic',
    name: 'QUIC & UDP Transport',
    status: 'LOCKED',
    mastery: 0,
    levelLabel: 'Prerequisite Locked',
  },
]

export function LessonSkillSection({
  skills = DEFAULT_SKILLS,
  roadmapId = 'demo-roadmap-1',
}: LessonSkillSectionProps) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '16px' }}>
      {/* Section Header */}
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
            <GitFork className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
            <span>Skills You&apos;re Building</span>
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'rgb(var(--text-secondary))' }}>
            Concepts unlocked and mastered through this module
          </p>
        </div>

        <Link to={`/learn/${roadmapId}/skills`} style={{ textDecoration: 'none' }}>
          <Button
            variant="ghost"
            size="sm"
            style={{
              borderRadius: '10px',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <span>Open Skill Graph</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      {/* Skill Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '14px',
        }}
      >
        {skills.map((sk) => {
          const isLocked = sk.status === 'LOCKED'
          const isProficient = sk.status === 'PROFICIENT' || sk.status === 'MASTERED'

          return (
            <div
              key={sk.id}
              style={{
                padding: '16px 18px',
                borderRadius: '16px',
                border: '1px solid rgb(var(--border-subtle))',
                backgroundColor: 'rgb(var(--bg-surface))',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                boxShadow: '0 4px 14px rgb(var(--glass-shadow) / 0.08)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '0.85rem',
                      fontWeight: 800,
                      color: 'rgb(var(--text-primary))',
                      lineHeight: 1.3,
                    }}
                  >
                    {sk.name}
                  </h3>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: isLocked
                        ? 'rgb(var(--text-tertiary))'
                        : isProficient
                          ? 'rgb(var(--text-success))'
                          : 'rgb(var(--text-brand))',
                    }}
                  >
                    {sk.levelLabel}
                  </span>
                </div>

                <div style={{ flexShrink: 0 }}>
                  {isLocked ? (
                    <Lock className="w-4 h-4" style={{ color: 'rgb(var(--text-tertiary))' }} />
                  ) : isProficient ? (
                    <CheckCircle2
                      className="w-4 h-4"
                      style={{ color: 'rgb(var(--text-success))' }}
                    />
                  ) : (
                    <Sparkles className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
                  )}
                </div>
              </div>

              {/* Mastery Progress Bar */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.7rem',
                    fontFamily: 'var(--font-mono, monospace)',
                  }}
                >
                  <span style={{ color: 'rgb(var(--text-tertiary))' }}>Mastery</span>
                  <span style={{ fontWeight: 800, color: 'rgb(var(--text-primary))' }}>
                    {sk.mastery}%
                  </span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '5px',
                    borderRadius: '999px',
                    backgroundColor: 'rgb(var(--bg-sunken))',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      borderRadius: '999px',
                      backgroundColor: isProficient
                        ? 'rgb(var(--bg-success-subtle))'
                        : 'rgb(var(--bg-brand-primary))',
                      width: `${String(sk.mastery)}%`,
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
