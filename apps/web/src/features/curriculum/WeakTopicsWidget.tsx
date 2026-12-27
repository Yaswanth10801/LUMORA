import { AlertTriangle, RotateCw, TrendingUp, ChevronRight, Target } from 'lucide-react'

import { type PersonalizedSkillNode } from '../../services/skill-graph.service'

interface WeakTopicsWidgetProps {
  nodes: PersonalizedSkillNode[]
  onSelectSkill: (skill: PersonalizedSkillNode) => void
  onReviewSkill: (skill: PersonalizedSkillNode) => void
}

export function WeakTopicsWidget({ nodes, onSelectSkill, onReviewSkill }: WeakTopicsWidgetProps) {
  // Filter skills that have low mastery (< 70%) but have had exposure or are in developing/reviewing state
  const weakTopics = nodes
    .filter(
      (n) =>
        (n.exposureCount > 0 || n.status === 'LEARNING' || n.status === 'DEVELOPING') &&
        n.mastery > 0 &&
        n.mastery < 0.7,
    )
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 3)

  if (weakTopics.length === 0) return null

  return (
    <div
      className="p-4 rounded-2xl shadow-sm space-y-3"
      style={{
        backgroundColor: 'rgb(var(--bg-warning-subtle))',
        border: '1px solid rgb(var(--border-warning))',
      }}
    >
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              color: 'rgb(var(--text-warning))',
            }}
          >
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold" style={{ color: 'rgb(var(--text-warning))' }}>
              Focus Needed — Low Retention
            </h3>
            <p className="text-[11px]" style={{ color: 'rgb(var(--text-secondary))' }}>
              Spaced repetition recommended
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md"
          style={{
            backgroundColor: 'rgb(var(--bg-surface))',
            color: 'rgb(var(--text-warning))',
            border: '1px solid rgb(var(--border-warning))',
          }}
        >
          <TrendingUp className="w-3 h-3" />
          {weakTopics.length} topic{weakTopics.length > 1 ? 's' : ''} below 70%
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {weakTopics.map((skill) => {
          const masteryPct = Math.round(skill.mastery * 100)

          return (
            <div
              key={skill.slug}
              onClick={() => {
                onSelectSkill(skill)
              }}
              className="p-3 rounded-xl flex flex-col gap-2.5 cursor-pointer transition-all"
              style={{
                backgroundColor: 'rgb(var(--bg-surface))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4
                    className="text-xs font-semibold leading-snug line-clamp-2"
                    style={{ color: 'rgb(var(--text-primary))' }}
                  >
                    {skill.name}
                  </h4>
                  <p
                    className="text-[11px] mt-0.5 flex items-center gap-1"
                    style={{ color: 'rgb(var(--text-tertiary))' }}
                  >
                    <Target className="w-3 h-3 shrink-0" />
                    {skill.domain}
                  </p>
                </div>
                {/* Mastery percentage indicator */}
                <span
                  className="text-sm font-bold tabular-nums shrink-0"
                  style={{ color: 'rgb(var(--text-warning))' }}
                >
                  {masteryPct}%
                </span>
              </div>

              {/* Mini progress bar */}
              <div
                className="h-1 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'rgb(var(--bg-sunken))' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${String(Math.max(4, masteryPct))}%`,
                    backgroundColor: 'rgb(var(--text-warning))',
                  }}
                />
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onReviewSkill(skill)
                }}
                className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all"
                style={{
                  backgroundColor: 'rgb(var(--bg-warning-subtle))',
                  color: 'rgb(var(--text-warning))',
                  border: '1px solid rgb(var(--border-warning))',
                }}
              >
                <RotateCw className="w-3 h-3" />
                Review Now
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
