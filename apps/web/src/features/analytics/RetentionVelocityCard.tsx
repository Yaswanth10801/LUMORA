import { TrendingUp, Clock, ShieldAlert, Zap, Calendar, Brain, Info } from 'lucide-react'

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

  const cleanBasis = projectionBasis
    ? projectionBasis
        .replace(/Estimated from baseline pace\s*/i, 'Pace: ')
        .replace(/\.?\s*Practice more to personalize\.?/i, '')
    : 'Adaptive pace model'

  const velocityTarget = Math.max(velocity.targetSkillsPerWeek || 2.0, 1)
  const velocityPct = Math.min(100, Math.round((velocity.skillsPerWeek / velocityTarget) * 100))

  // SVG Chart Geometry for the Retention Curve
  const svgWidth = 520
  const svgHeight = 144
  const paddingX = 42
  const paddingY = 30
  const chartWidth = svgWidth - paddingX * 2
  const chartHeight = svgHeight - paddingY * 2

  const minRetention = 68
  const maxRetention = 100

  const coords = retentionCurve.map((point, index) => {
    const x = paddingX + (index / (retentionCurve.length - 1)) * chartWidth
    const ratio = (point.retention - minRetention) / (maxRetention - minRetention)
    const y = paddingY + (1 - Math.max(0, Math.min(1, ratio))) * chartHeight
    return { x, y, day: point.day, retention: point.retention }
  })

  // Smooth cubic Bézier spline calculation
  const firstCoord = coords[0] ?? { x: paddingX, y: paddingY }
  const lastCoord = coords[coords.length - 1] ?? { x: svgWidth - paddingX, y: chartHeight }
  let linePath = `M ${String(firstCoord.x)},${String(firstCoord.y)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i]
    const p1 = coords[i + 1]
    if (p0 && p1) {
      const cpx1 = p0.x + (p1.x - p0.x) / 2
      const cpy1 = p0.y
      const cpx2 = p0.x + (p1.x - p0.x) / 2
      const cpy2 = p1.y
      linePath += ` C ${String(cpx1)},${String(cpy1)} ${String(cpx2)},${String(cpy2)} ${String(p1.x)},${String(p1.y)}`
    }
  }

  const baselineY = svgHeight - 20
  const areaPath = `${linePath} L ${String(lastCoord.x)},${String(baselineY)} L ${String(firstCoord.x)},${String(baselineY)} Z`

  // 80% baseline reference line
  const baseline80Ratio = (80 - minRetention) / (maxRetention - minRetention)
  const baseline80Y = paddingY + (1 - baseline80Ratio) * chartHeight

  return (
    <section className="retention-card" aria-label="Learning velocity & projections">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Header */}
        <div className="retention-card__header">
          <div className="retention-card__title-group">
            <div
              className="retention-card__icon"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '12px',
                background:
                  'linear-gradient(135deg, rgb(var(--bg-info-subtle)) 0%, rgb(var(--bg-brand-subtle)) 100%)',
                border: '1px solid rgb(var(--border-info))',
                color: 'rgb(var(--text-info))',
              }}
            >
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
              padding: '5px 12px',
              borderRadius: '9999px',
              fontSize: '0.6875rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              background:
                velocity.trend === 'accelerating'
                  ? 'rgb(var(--bg-success-subtle))'
                  : velocity.trend === 'on_track'
                    ? 'rgb(var(--bg-info-subtle))'
                    : 'rgb(var(--bg-warning-subtle))',
              color:
                velocity.trend === 'accelerating'
                  ? 'rgb(var(--text-success))'
                  : velocity.trend === 'on_track'
                    ? 'rgb(var(--text-info))'
                    : 'rgb(var(--text-warning))',
              border: `1px solid ${
                velocity.trend === 'accelerating'
                  ? 'rgb(var(--border-success-subtle))'
                  : velocity.trend === 'on_track'
                    ? 'rgb(var(--border-info))'
                    : 'rgb(var(--border-warning-subtle))'
              }`,
            }}
          >
            {velocity.trend === 'accelerating'
              ? '🚀 Accelerating Pace'
              : velocity.trend === 'on_track'
                ? '✦ On Track'
                : '⚡ Needs Momentum'}
          </span>
        </div>

        {/* 3-Column Spacious Metrics Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Actual Velocity */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '14px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                className="retention-card__box-label"
                style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                <Zap style={{ width: 12, height: 12, color: 'rgb(var(--text-warning))' }} />
                Weekly Velocity
              </span>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                <span
                  style={{
                    fontSize: '1.5rem',
                    lineHeight: '2rem',
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                    color: 'rgb(var(--text-primary))',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {velocity.skillsPerWeek}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))' }}>
                  skills / wk
                </span>
              </div>
            </div>

            <div>
              <div
                style={{
                  width: '100%',
                  height: '4px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  overflow: 'hidden',
                  marginBottom: '4px',
                }}
              >
                <div
                  style={{
                    width: `${String(velocityPct)}%`,
                    height: '100%',
                    backgroundColor: velocityPct > 0 ? 'rgb(var(--warning-500))' : 'transparent',
                    borderRadius: '9999px',
                  }}
                />
              </div>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Target: {velocity.targetSkillsPerWeek} skills/wk
              </span>
            </div>
          </div>

          {/* Projected Finish */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '14px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                className="retention-card__box-label"
                style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                <Calendar style={{ width: 12, height: 12, color: 'rgb(var(--text-info))' }} />
                Target Finish
              </span>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                <span
                  style={{
                    fontSize: '1.25rem',
                    lineHeight: '1.75rem',
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                    color: 'rgb(var(--text-info))',
                    letterSpacing: '-0.015em',
                  }}
                >
                  {formattedFinishDate}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-primary))',
                }}
              >
                ~{estimatedWeeks ?? 0} wks remaining
              </span>
              <span
                style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))' }}
                title={projectionBasis}
              >
                {cleanBasis}
              </span>
            </div>
          </div>

          {/* Peak Focus Time */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '14px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                className="retention-card__box-label"
                style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                <Clock style={{ width: 12, height: 12, color: 'rgb(var(--text-success))' }} />
                Optimal Rhythm
              </span>
            </div>

            <div>
              <span
                style={{
                  fontSize: '1.0625rem',
                  lineHeight: '1.5rem',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-primary))',
                  letterSpacing: '-0.005em',
                }}
              >
                {optimalStudyTime.optimalTimeWindow}
              </span>
            </div>

            <div>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                ~{optimalStudyTime.averageSessionMinutes}m avg session
              </span>
            </div>
          </div>
        </div>

        {/* Memory Retention Curve (Ebbinghaus Spaced Decay) */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: '16px',
            backgroundColor: 'rgb(var(--bg-elevated))',
            border: '1px solid rgb(var(--border-subtle))',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <Brain style={{ width: 14, height: 14, color: 'rgb(var(--text-info))' }} />
              <span
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: 'rgb(var(--text-primary))',
                }}
              >
                Memory Retention Curve
              </span>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                (~2%/wk baseline decay)
              </span>
            </div>

            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-info))',
                backgroundColor: 'rgb(var(--bg-info-subtle))',
                padding: '2px 8px',
                borderRadius: '6px',
                border: '1px solid rgb(var(--border-info))',
              }}
            >
              {retentionCurve[retentionCurve.length - 1]?.retention}% Projected @ 60d
            </span>
          </div>

          {/* SVG Smooth Retention Curve */}
          <div style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              role="img"
              aria-label={`Memory retention curve projected at ${String(retentionCurve[retentionCurve.length - 1]?.retention ?? 80)}% after 60 days`}
              viewBox={`0 0 ${String(svgWidth)} ${String(svgHeight)}`}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <defs>
                <linearGradient id="retentionGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(var(--info-400))" stopOpacity="0.32" />
                  <stop offset="85%" stopColor="rgb(var(--info-400))" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="rgb(var(--info-400))" stopOpacity="0.0" />
                </linearGradient>
                <filter id="glowEffect" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* 80% Target Baseline Reference Line */}
              <line
                x1={paddingX - 15}
                y1={baseline80Y}
                x2={svgWidth - paddingX + 15}
                y2={baseline80Y}
                stroke="rgb(var(--border-default))"
                strokeDasharray="4 4"
              />
              <text
                x={paddingX - 10}
                y={baseline80Y - 6}
                fill="rgb(var(--text-tertiary))"
                fontSize="11"
                fontFamily="var(--font-sans)"
                fontWeight="500"
              >
                80% Retention Floor
              </text>

              {/* Shaded Area Below Curve */}
              <path d={areaPath} fill="url(#retentionGradient)" />

              {/* Glowing Retention Spline */}
              <path
                d={linePath}
                fill="none"
                stroke="rgb(var(--info-400))"
                strokeWidth="2.75"
                strokeLinecap="round"
                filter="url(#glowEffect)"
              />

              {/* Interactive Nodes and Percentage Markers */}
              {coords.map((c, idx) => (
                <g key={idx}>
                  {/* Subtle vertical indicator line */}
                  <line
                    x1={c.x}
                    y1={c.y + 7}
                    x2={c.x}
                    y2={baselineY - 5}
                    stroke="rgb(var(--border-subtle))"
                    strokeDasharray="2 2"
                  />

                  {/* Percentage label above dot */}
                  <text
                    x={c.x}
                    y={c.y - 10}
                    textAnchor="middle"
                    fill="rgb(var(--text-primary))"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="var(--font-sans)"
                  >
                    {c.retention}%
                  </text>

                  {/* Node Outer Circle */}
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={5}
                    fill="rgb(var(--info-400))"
                    stroke="rgb(var(--bg-elevated))"
                    strokeWidth={2}
                  />
                  {/* Node Center Pip */}
                  <circle cx={c.x} cy={c.y} r={2} fill="rgb(var(--text-on-brand))" />

                  {/* Day Label underneath */}
                  <text
                    x={c.x}
                    y={baselineY + 14}
                    textAnchor="middle"
                    fill="rgb(var(--text-secondary))"
                    fontSize="11"
                    fontWeight="500"
                    fontFamily="var(--font-sans)"
                  >
                    Day {c.day}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              paddingTop: '6px',
              borderTop: '1px solid rgb(var(--border-subtle))',
              fontSize: '0.75rem',
              lineHeight: '1.125rem',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            <Info
              style={{ width: 12, height: 12, color: 'rgb(var(--text-info))', flexShrink: 0 }}
            />
            <span>
              Spaced retrieval practice counters Ebbinghaus retention decay and secures long-term
              recall.
            </span>
          </div>
        </div>

        {/* Drop-off Risk Intervention Banner */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            backgroundColor:
              dropOffRisk.riskLevel === 'HIGH'
                ? 'rgb(var(--bg-danger-subtle))'
                : dropOffRisk.riskLevel === 'MEDIUM'
                  ? 'rgb(var(--bg-warning-subtle))'
                  : 'rgb(var(--bg-success-subtle))',
            border: `1px solid ${
              dropOffRisk.riskLevel === 'HIGH'
                ? 'rgb(var(--border-danger-subtle))'
                : dropOffRisk.riskLevel === 'MEDIUM'
                  ? 'rgb(var(--border-warning-subtle))'
                  : 'rgb(var(--border-success-subtle))'
            }`,
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              backgroundColor:
                dropOffRisk.riskLevel === 'HIGH'
                  ? 'rgb(var(--danger-500) / 0.15)'
                  : dropOffRisk.riskLevel === 'MEDIUM'
                    ? 'rgb(var(--warning-500) / 0.15)'
                    : 'rgb(var(--success-500) / 0.15)',
              color:
                dropOffRisk.riskLevel === 'HIGH'
                  ? 'rgb(var(--text-danger))'
                  : dropOffRisk.riskLevel === 'MEDIUM'
                    ? 'rgb(var(--text-warning))'
                    : 'rgb(var(--text-success))',
            }}
          >
            <ShieldAlert style={{ width: 16, height: 16 }} />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '0.8125rem',
                  fontWeight: 600,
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
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Score {dropOffRisk.riskScore}/100
              </span>
            </div>
            <p
              style={{
                margin: '2px 0 0 0',
                fontSize: '0.75rem',
                color: 'rgb(var(--text-primary))',
                lineHeight: 1.4,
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
