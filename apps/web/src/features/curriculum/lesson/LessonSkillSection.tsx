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
    <section className="space-y-4 pt-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2
            className="text-base font-bold tracking-tight flex items-center gap-2"
            style={{ color: 'rgb(var(--text-primary))' }}
          >
            <GitFork className="w-4 h-4" style={{ color: 'rgb(var(--text-brand))' }} />
            <span>Skills You&apos;re Building</span>
          </h2>
          <p className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
            Concepts unlocked and mastered through this lesson
          </p>
        </div>

        <Link to={`/learn/${roadmapId}/skills`}>
          <Button
            variant="ghost"
            size="sm"
            className="rounded-xl text-xs font-semibold flex items-center gap-1.5"
            style={{ color: 'rgb(var(--text-brand))' }}
          >
            <span>Open Skill Graph</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      {/* Skill Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {skills.map((sk) => {
          const isLocked = sk.status === 'LOCKED'
          const isProficient = sk.status === 'PROFICIENT' || sk.status === 'MASTERED'

          return (
            <div
              key={sk.id}
              className="p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all hover:scale-[1.01]"
              style={{
                backgroundColor: 'rgb(var(--bg-surface))',
                borderColor: 'rgb(var(--border-subtle))',
              }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-xs font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                    {sk.name}
                  </h3>
                  <span
                    className="text-[11px] font-medium"
                    style={{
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

                <div className="shrink-0">
                  {isLocked ? (
                    <Lock className="w-3.5 h-3.5" style={{ color: 'rgb(var(--text-tertiary))' }} />
                  ) : isProficient ? (
                    <CheckCircle2
                      className="w-3.5 h-3.5"
                      style={{ color: 'rgb(var(--text-success))' }}
                    />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" style={{ color: 'rgb(var(--text-brand))' }} />
                  )}
                </div>
              </div>

              {/* Mastery Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span style={{ color: 'rgb(var(--text-tertiary))' }}>Mastery</span>
                  <span
                    className="font-bold"
                    style={{
                      color: isLocked ? 'rgb(var(--text-tertiary))' : 'rgb(var(--text-primary))',
                    }}
                  >
                    {sk.mastery}%
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'rgb(var(--bg-sunken))' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${String(sk.mastery)}%`,
                      backgroundColor: isProficient
                        ? 'rgb(var(--bg-success-primary, 34 197 94))'
                        : 'rgb(var(--bg-brand-primary))',
                    }}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Visual Linear Knowledge Chain Preview */}
      <div
        className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'rgb(var(--bg-sunken))',
          borderColor: 'rgb(var(--border-subtle))',
        }}
      >
        <div className="space-y-1">
          <span
            className="text-[10px] font-mono font-bold uppercase tracking-wider block"
            style={{ color: 'rgb(var(--text-tertiary))' }}
          >
            Prerequisite Sequence
          </span>
          <div className="flex items-center gap-2 text-xs font-semibold flex-wrap">
            <span style={{ color: 'rgb(var(--text-success))' }}>HTTP/1.1 ✓</span>
            <span style={{ color: 'rgb(var(--text-tertiary))' }}>→</span>
            <span style={{ color: 'rgb(var(--text-brand))' }}>HTTP/2 (Active)</span>
            <span style={{ color: 'rgb(var(--text-tertiary))' }}>→</span>
            <span style={{ color: 'rgb(var(--text-secondary))' }}>Multiplexing</span>
            <span style={{ color: 'rgb(var(--text-tertiary))' }}>→</span>
            <span style={{ color: 'rgb(var(--text-tertiary))' }}>HTTP/3 🔒</span>
          </div>
        </div>

        <Link to={`/learn/${roadmapId}/skills`}>
          <button
            type="button"
            className="text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all hover:scale-105"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-brand))',
            }}
          >
            Explore Interactive Graph →
          </button>
        </Link>
      </div>
    </section>
  )
}
