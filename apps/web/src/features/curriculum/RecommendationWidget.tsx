import { Play, RotateCw, Sparkles, Brain, Clock, ChevronRight, Zap } from 'lucide-react'

import { type PersonalizedSkillNode } from '../../services/skill-graph.service'

interface RecommendationWidgetProps {
  nodes: PersonalizedSkillNode[]
  onSelectSkill: (skill: PersonalizedSkillNode) => void
  onStartLearning: (skill: PersonalizedSkillNode) => void
}

export function RecommendationWidget({
  nodes,
  onSelectSkill,
  onStartLearning,
}: RecommendationWidgetProps) {
  // 1. Group topics by state (Learnify Recommendation Strategy)
  const dueReviews = nodes.filter(
    (n) =>
      n.status === 'REVIEW_DUE' ||
      ((n.status === 'MASTERED' || n.status === 'PROFICIENT') &&
        n.lastStudiedAt &&
        Date.now() - new Date(n.lastStudiedAt).getTime() > 3 * 24 * 60 * 60 * 1000),
  )

  const learningTopics = nodes.filter((n) => n.status === 'LEARNING' || n.status === 'DEVELOPING')

  const availableTopics = nodes
    .filter((n) => n.status === 'AVAILABLE' && n.isUnlocked)
    .sort((a, b) => a.difficulty - b.difficulty)

  // 2. Prioritized Top 4 recommendations
  const recommendations: {
    skill: PersonalizedSkillNode
    type: 'review' | 'learning' | 'new'
  }[] = [
    ...dueReviews.map((skill) => ({ skill, type: 'review' as const })),
    ...learningTopics.map((skill) => ({ skill, type: 'learning' as const })),
    ...availableTopics.map((skill) => ({ skill, type: 'new' as const })),
  ].slice(0, 4)

  if (recommendations.length === 0) return null

  const getTypeConfig = (type: 'review' | 'learning' | 'new') => {
    switch (type) {
      case 'learning':
        return {
          label: 'Continue',
          icon: Play,
          badgeBg: 'rgb(var(--bg-brand-subtle))',
          badgeText: 'rgb(var(--text-brand))',
          badgeBorder: 'rgb(var(--border-subtle))',
          btnBg: 'rgb(var(--bg-brand-primary))',
          btnText: 'rgb(var(--text-on-brand))',
          btnLabel: 'Resume',
          accentGlow: 'rgb(var(--bg-brand-primary) / 0.12)',
        }
      case 'review':
        return {
          label: 'Review Due',
          icon: RotateCw,
          badgeBg: 'rgb(var(--bg-warning-subtle))',
          badgeText: 'rgb(var(--text-warning))',
          badgeBorder: 'rgb(var(--border-warning))',
          btnBg: 'rgb(var(--text-warning))',
          btnText: 'rgb(var(--text-inverse))',
          btnLabel: 'Review',
          accentGlow: 'rgb(var(--text-warning) / 0.1)',
        }
      case 'new':
      default:
        return {
          label: 'New',
          icon: Sparkles,
          badgeBg: 'rgb(var(--bg-success-subtle))',
          badgeText: 'rgb(var(--text-success))',
          badgeBorder: 'rgb(var(--border-success))',
          btnBg: 'rgb(var(--bg-brand-primary))',
          btnText: 'rgb(var(--text-on-brand))',
          btnLabel: 'Start',
          accentGlow: 'rgb(var(--text-success) / 0.08)',
        }
    }
  }

  return (
    <div
      className="p-4 rounded-2xl shadow-sm space-y-3 transition-all"
      style={{
        backgroundColor: 'rgb(var(--bg-surface))',
        border: '1px solid rgb(var(--border-subtle))',
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
              Recommended Next Steps
            </h3>
            <p className="text-[11px]" style={{ color: 'rgb(var(--text-tertiary))' }}>
              Adaptive curriculum order
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md"
          style={{
            backgroundColor: 'rgb(var(--bg-brand-subtle))',
            color: 'rgb(var(--text-brand))',
            border: '1px solid rgb(var(--border-subtle))',
          }}
        >
          <Zap className="w-3 h-3" />
          {recommendations.length} suggestions
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {recommendations.map(({ skill, type }, idx) => {
          const config = getTypeConfig(type)
          const Icon = config.icon

          return (
            <div
              key={skill.slug}
              className="p-3.5 rounded-xl flex flex-col justify-between transition-all cursor-pointer group relative overflow-hidden"
              style={{
                backgroundColor: 'rgb(var(--bg-elevated))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
              onClick={() => {
                onSelectSkill(skill)
              }}
            >
              {/* Subtle index badge */}
              <div
                className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-tertiary))',
                }}
              >
                {idx + 1}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: config.badgeBg,
                      color: config.badgeText,
                      border: `1px solid ${config.badgeBorder}`,
                    }}
                  >
                    <Icon className="w-3 h-3" />
                    {config.label}
                  </span>
                </div>

                <h4
                  className="text-sm font-semibold leading-tight line-clamp-2"
                  style={{ color: 'rgb(var(--text-primary))' }}
                >
                  {skill.name}
                </h4>

                <div
                  className="flex items-center gap-2 text-[11px]"
                  style={{ color: 'rgb(var(--text-secondary))' }}
                >
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {skill.estimatedMinutes}m
                  </span>
                  <span
                    className="w-0.5 h-0.5 rounded-full"
                    style={{ backgroundColor: 'rgb(var(--border-strong))' }}
                  />
                  <span>{skill.domain}</span>
                </div>
              </div>

              <div
                className="pt-3 mt-2 flex items-center gap-2"
                style={{ borderTop: '1px solid rgb(var(--border-subtle))' }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onStartLearning(skill)
                  }}
                  className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                  style={{
                    backgroundColor: config.btnBg,
                    color: config.btnText,
                  }}
                >
                  <Play className="w-3 h-3 fill-current" />
                  {config.btnLabel}
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
