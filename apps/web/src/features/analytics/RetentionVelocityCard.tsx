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
    <div
      className="p-5 rounded-2xl border flex flex-col justify-between"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.65)' /* token-allow */,
        borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */,
        backdropFilter: 'blur(16px)',
      }}
    >
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(99, 102, 241, 0.15)' /* token-allow */,
                color: '#818cf8' /* token-allow */,
              }}
            >
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: '#f8fafc' /* token-allow */ }}>
                Learning Velocity & Projections
              </h3>
              <p className="text-[11px]" style={{ color: '#94a3b8' /* token-allow */ }}>
                Real-time cadence, retention curve & completion forecast
              </p>
            </div>
          </div>

          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 uppercase tracking-wider"
            style={{
              backgroundColor:
                velocity.trend === 'accelerating'
                  ? 'rgba(16, 185, 129, 0.15)' /* token-allow */
                  : velocity.trend === 'on_track'
                    ? 'rgba(56, 189, 248, 0.15)' /* token-allow */
                    : 'rgba(245, 158, 11, 0.15)' /* token-allow */,
              color:
                velocity.trend === 'accelerating'
                  ? '#34d399' /* token-allow */
                  : velocity.trend === 'on_track'
                    ? '#38bdf8' /* token-allow */
                    : '#fbbf24' /* token-allow */,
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
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Velocity Metric */}
          <div
            className="p-3 rounded-xl border"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.4)' /* token-allow */,
              borderColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
            }}
          >
            <span
              className="text-[10px] font-bold uppercase tracking-wider block mb-1"
              style={{ color: '#94a3b8' /* token-allow */ }}
            >
              Actual Velocity
            </span>
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-lg font-mono font-bold"
                style={{ color: '#f8fafc' /* token-allow */ }}
              >
                {velocity.skillsPerWeek}
              </span>
              <span className="text-xs" style={{ color: '#94a3b8' /* token-allow */ }}>
                skills / week
              </span>
            </div>
            <span className="text-[10px] block mt-1" style={{ color: '#64748b' /* token-allow */ }}>
              Target: {velocity.targetSkillsPerWeek} skills/wk
            </span>
          </div>

          {/* Projected Finish */}
          <div
            className="p-3 rounded-xl border"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.4)' /* token-allow */,
              borderColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
            }}
          >
            <span
              className="text-[10px] font-bold uppercase tracking-wider block mb-1"
              style={{ color: '#94a3b8' /* token-allow */ }}
            >
              Projected Finish
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold" style={{ color: '#38bdf8' /* token-allow */ }}>
                {formattedFinishDate}
              </span>
            </div>
            <span className="text-[10px] block mt-1" style={{ color: '#64748b' /* token-allow */ }}>
              ~{estimatedWeeks ?? 0} wks ({projectionBasis})
            </span>
          </div>
        </div>

        {/* Peak Study Time Window */}
        <div
          className="p-2.5 rounded-xl border mb-3 flex items-center justify-between text-xs"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.4)' /* token-allow */,
            borderColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
          }}
        >
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" style={{ color: '#38bdf8' /* token-allow */ }} />
            <span className="text-[11px]" style={{ color: '#cbd5e1' /* token-allow */ }}>
              Peak Concentration:{' '}
              <strong style={{ color: '#f8fafc' /* token-allow */ }}>
                {optimalStudyTime.optimalTimeWindow}
              </strong>
            </span>
          </div>
          <span className="text-[10px] font-mono" style={{ color: '#94a3b8' /* token-allow */ }}>
            ~{optimalStudyTime.averageSessionMinutes}m avg session
          </span>
        </div>

        {/* Retention Forecast Curve SVG */}
        <div
          className="p-3 rounded-xl border mb-3"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.4)' /* token-allow */,
            borderColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: '#94a3b8' /* token-allow */ }}
            >
              Memory Retention Forecast (~2%/wk decay)
            </span>
            <span className="text-[10px] font-mono" style={{ color: '#38bdf8' /* token-allow */ }}>
              {retentionCurve[retentionCurve.length - 1]?.retention}% @ 60d
            </span>
          </div>

          {/* Mini Retention Sparkline Curve */}
          <div className="h-14 w-full flex items-end gap-2 pt-2">
            {retentionCurve.map((point, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-t transition-all duration-300"
                  style={{
                    height: `${Math.max(10, point.retention * 0.45)}px`,
                    backgroundColor:
                      point.retention >= 90
                        ? 'rgba(56, 189, 248, 0.7)' /* token-allow */
                        : point.retention >= 80
                          ? 'rgba(56, 189, 248, 0.4)' /* token-allow */
                          : 'rgba(245, 158, 11, 0.4)' /* token-allow */,
                  }}
                  title={`Day ${point.day}: ${point.retention}% retention`}
                />
                <span
                  className="text-[8px] font-mono"
                  style={{ color: '#64748b' /* token-allow */ }}
                >
                  {point.day}d
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Drop-off Risk Intervention */}
        <div
          className="p-3 rounded-xl border flex items-start gap-2.5"
          style={{
            backgroundColor:
              dropOffRisk.riskLevel === 'HIGH'
                ? 'rgba(239, 68, 68, 0.1)' /* token-allow */
                : dropOffRisk.riskLevel === 'MEDIUM'
                  ? 'rgba(245, 158, 11, 0.1)' /* token-allow */
                  : 'rgba(16, 185, 129, 0.08)' /* token-allow */,
            borderColor:
              dropOffRisk.riskLevel === 'HIGH'
                ? 'rgba(239, 68, 68, 0.25)' /* token-allow */
                : dropOffRisk.riskLevel === 'MEDIUM'
                  ? 'rgba(245, 158, 11, 0.25)' /* token-allow */
                  : 'rgba(16, 185, 129, 0.2)' /* token-allow */,
          }}
        >
          <ShieldAlert
            className="w-4 h-4 flex-shrink-0 mt-0.5"
            style={{
              color:
                dropOffRisk.riskLevel === 'HIGH'
                  ? '#f87171' /* token-allow */
                  : dropOffRisk.riskLevel === 'MEDIUM'
                    ? '#fbbf24' /* token-allow */
                    : '#34d399' /* token-allow */,
            }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span
                className="text-[11px] font-bold"
                style={{
                  color:
                    dropOffRisk.riskLevel === 'HIGH'
                      ? '#fca5a5' /* token-allow */
                      : dropOffRisk.riskLevel === 'MEDIUM'
                        ? '#fde68a' /* token-allow */
                        : '#a7f3d0' /* token-allow */,
                }}
              >
                Retention Risk: {dropOffRisk.riskLevel}
              </span>
              <span
                className="text-[10px] font-mono"
                style={{ color: '#94a3b8' /* token-allow */ }}
              >
                Score {dropOffRisk.riskScore}/100
              </span>
            </div>
            <p
              className="text-[10px] leading-relaxed"
              style={{ color: '#cbd5e1' /* token-allow */ }}
            >
              {dropOffRisk.recommendedAction}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
