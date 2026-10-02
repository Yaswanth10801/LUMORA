import { TrendingUp, Clock, ShieldAlert } from 'lucide-react'
import type {
  VelocityStats,
  DropOffRisk,
  OptimalStudyTime,
  RetentionPoint,
} from '../../services/analytics.service'

interface RetentionVelocityCardProps {
  velocity: VelocityStats
  dropOffRisk: DropOffRisk
  optimalStudyTime: OptimalStudyTime
  projectedFinishDate: string | null
  estimatedWeeks: number | null
  projectionBasis: string
  retentionCurve?: RetentionPoint[]
}

export function RetentionVelocityCard({
  velocity,
  dropOffRisk,
  optimalStudyTime,
  projectedFinishDate,
  estimatedWeeks,
  projectionBasis,
  retentionCurve = [
    { day: 0, retention: 100 },
    { day: 7, retention: 98 },
    { day: 14, retention: 94 },
    { day: 30, retention: 88 },
    { day: 60, retention: 80 },
  ],
}: RetentionVelocityCardProps) {
  const formattedFinishDate = projectedFinishDate
    ? new Date(projectedFinishDate).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'TBD'

  return (
    <section className="retention-card" aria-label="Learning velocity & projections">
      <div>
        {/* Header */}
        <div className="retention-card__header">
          <div className="retention-card__title-group">
            <div className="retention-card__icon">
              <TrendingUp style={{ width: 18, height: 18 }} />
            </div>
            <div>
              <h3 className="study-heatmap__title">Learning Velocity & Projections</h3>
              <p className="study-heatmap__desc">Cadence, retention curve & completion forecast</p>
            </div>
          </div>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '0.6875rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              background:
                velocity.trend === 'accelerating'
                  ? 'rgb(var(--bg-success-subtle))'
                  : velocity.trend === 'on_track'
                    ? 'rgb(var(--bg-brand-subtle))'
                    : 'rgb(var(--bg-warning-subtle))',
              color:
                velocity.trend === 'accelerating'
                  ? 'rgb(var(--text-success))'
                  : velocity.trend === 'on_track'
                    ? 'rgb(var(--text-brand))'
                    : 'rgb(var(--text-warning))',
              border: `1px solid ${
                velocity.trend === 'accelerating'
                  ? 'rgb(var(--border-success-subtle))'
                  : velocity.trend === 'on_track'
                    ? 'rgb(var(--border-brand-subtle))'
                    : 'rgb(var(--border-warning-subtle))'
              }`,
            }}
          >
            {velocity.trend === 'accelerating'
              ? '🚀 Accelerating'
              : velocity.trend === 'on_track'
                ? '✦ On Track'
                : '⚡ Needs Focus'}
          </span>
        </div>

        {/* 2-Column Metrics */}
        <div
          className="retention-card__metrics"
          style={{ marginTop: '16px', marginBottom: '14px' }}
        >
          {/* Velocity Metric */}
          <div className="retention-card__box">
            <span className="retention-card__box-label">Actual Velocity</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
              <span className="retention-card__box-val">{velocity.skillsPerWeek}</span>
              <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))' }}>
                skills / week
              </span>
            </div>
            <span className="retention-card__box-sub">
              Target: {velocity.targetSkillsPerWeek} skills/wk
            </span>
          </div>

          {/* Projected Finish */}
          <div className="retention-card__box">
            <span className="retention-card__box-label">Projected Finish</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
              <span className="retention-card__box-val" style={{ color: 'rgb(var(--text-brand))' }}>
                {formattedFinishDate}
              </span>
            </div>
            <span className="retention-card__box-sub">
              ~{estimatedWeeks ?? 0} wks ({projectionBasis})
            </span>
          </div>
        </div>

        {/* Peak Study Time Window */}
        <div className="retention-card__peak" style={{ marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock style={{ width: 14, height: 14, color: 'rgb(var(--text-brand))' }} />
            <span style={{ color: 'rgb(var(--text-secondary))' }}>
              Peak Concentration:{' '}
              <strong style={{ color: 'rgb(var(--text-primary))' }}>
                {optimalStudyTime.optimalTimeWindow}
              </strong>
            </span>
          </div>
          <span
            style={{
              fontFamily: 'var(--font-mono, monospace)',
              fontSize: '0.6875rem',
              color: 'rgb(var(--text-tertiary))',
            }}
          >
            ~{optimalStudyTime.averageSessionMinutes}m avg session
          </span>
        </div>

        {/* Retention Forecast Curve */}
        <div className="retention-card__sparkline-wrap" style={{ marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="retention-card__box-label">
              Memory Retention Forecast (~2%/wk decay)
            </span>
            <span
              style={{
                fontFamily: 'var(--font-mono, monospace)',
                fontSize: '0.6875rem',
                color: 'rgb(var(--text-brand))',
                fontWeight: 700,
              }}
            >
              {retentionCurve[retentionCurve.length - 1]?.retention}% @ 60d
            </span>
          </div>

          <div className="retention-card__sparkline-bars">
            {retentionCurve.map((point, idx) => (
              <div key={idx} className="retention-card__bar-col">
                <div
                  className="retention-card__bar"
                  style={{
                    height: `${Math.max(8, point.retention * 0.44)}px`,
                    backgroundColor:
                      point.retention >= 90
                        ? 'rgb(var(--text-brand))'
                        : point.retention >= 80
                          ? 'rgb(var(--text-brand) / 0.55)'
                          : 'rgb(var(--text-warning))',
                  }}
                  title={`Day ${point.day}: ${point.retention}% retention`}
                />
                <span
                  style={{
                    fontSize: '0.625rem',
                    fontFamily: 'var(--font-mono, monospace)',
                    color: 'rgb(var(--text-tertiary))',
                  }}
                >
                  {point.day}d
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Drop-off Risk Intervention */}
        <div
          className="retention-card__risk-box"
          style={{
            backgroundColor:
              dropOffRisk.riskLevel === 'HIGH'
                ? 'rgb(var(--bg-danger-subtle))'
                : dropOffRisk.riskLevel === 'MEDIUM'
                  ? 'rgb(var(--bg-warning-subtle))'
                  : 'rgb(var(--bg-success-subtle))',
            borderColor:
              dropOffRisk.riskLevel === 'HIGH'
                ? 'rgb(var(--border-danger-subtle))'
                : dropOffRisk.riskLevel === 'MEDIUM'
                  ? 'rgb(var(--border-warning-subtle))'
                  : 'rgb(var(--border-success-subtle))',
          }}
        >
          <ShieldAlert
            style={{
              width: 16,
              height: 16,
              flex: 'none',
              marginTop: 2,
              color:
                dropOffRisk.riskLevel === 'HIGH'
                  ? 'rgb(var(--text-danger))'
                  : dropOffRisk.riskLevel === 'MEDIUM'
                    ? 'rgb(var(--text-warning))'
                    : 'rgb(var(--text-success))',
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                marginBottom: '2px',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color:
                    dropOffRisk.riskLevel === 'HIGH'
                      ? 'rgb(var(--text-danger))'
                      : dropOffRisk.riskLevel === 'MEDIUM'
                        ? 'rgb(var(--text-warning))'
                        : 'rgb(var(--text-success))',
                }}
              >
                Retention Risk: {dropOffRisk.riskLevel}
              </span>
              <span
                style={{
                  fontSize: '0.6875rem',
                  fontFamily: 'var(--font-mono, monospace)',
                  color: 'rgb(var(--text-tertiary))',
                }}
              >
                Score {dropOffRisk.riskScore}/100
              </span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '0.6875rem',
                lineHeight: '1.2rem',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              {dropOffRisk.recommendedAction}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
