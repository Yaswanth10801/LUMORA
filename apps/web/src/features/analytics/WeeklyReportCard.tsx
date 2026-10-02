import { Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { WeeklyReportData } from '../../services/analytics.service'

interface WeeklyReportCardProps {
  report: WeeklyReportData | null
}

export function WeeklyReportCard({ report }: WeeklyReportCardProps) {
  if (!report) return null

  const startDate = new Date(report.weekStartDate).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
  const endDate = new Date(report.weekEndDate).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })

  return (
    <div
      className="p-5 rounded-2xl border transition-all"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.65)' /* token-allow */,
        borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */,
        backdropFilter: 'blur(16px)',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'rgba(168, 85, 247, 0.15)' /* token-allow */,
              color: '#c084fc' /* token-allow */,
            }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold" style={{ color: '#f8fafc' /* token-allow */ }}>
                AI Weekly Report
              </h3>
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider"
                style={{
                  backgroundColor: 'rgba(168, 85, 247, 0.15)' /* token-allow */,
                  color: '#c084fc' /* token-allow */,
                }}
              >
                Personalized
              </span>
            </div>
            <p className="text-[11px]" style={{ color: '#94a3b8' /* token-allow */ }}>
              Week of {startDate} – {endDate}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.05)' /* token-allow */,
              color: '#38bdf8' /* token-allow */,
              border: '1px solid rgba(255, 255, 255, 0.1)' /* token-allow */,
            }}
          >
            {report.hoursInvested} hrs studied
          </span>
          <span
            className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.05)' /* token-allow */,
              color: '#34d399' /* token-allow */,
              border: '1px solid rgba(255, 255, 255, 0.1)' /* token-allow */,
            }}
          >
            {report.quizAccuracy}% quiz avg
          </span>
        </div>
      </div>

      {/* Summary Narrative */}
      <div
        className="p-3.5 rounded-xl border mb-3 text-xs leading-relaxed"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.45)' /* token-allow */,
          borderColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
          color: '#e2e8f0' /* token-allow */,
        }}
      >
        {report.summary}
      </div>

      {/* Specific Signals: Improved & Slipping */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mb-3">
        {/* Improved Topics */}
        <div
          className="p-2.5 rounded-xl border"
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.05)' /* token-allow */,
            borderColor: 'rgba(16, 185, 129, 0.15)' /* token-allow */,
          }}
        >
          <span
            className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 mb-1"
            style={{ color: '#34d399' /* token-allow */ }}
          >
            <CheckCircle2 className="w-3 h-3" />
            Skills Advanced
          </span>
          <div className="flex flex-wrap gap-1">
            {report.skillsImproved.length > 0 ? (
              report.skillsImproved.map((s, idx) => (
                <span
                  key={idx}
                  className="text-[10px] px-2 py-0.5 rounded-md"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.12)' /* token-allow */,
                    color: '#a7f3d0' /* token-allow */,
                  }}
                >
                  {s}
                </span>
              ))
            ) : (
              <span className="text-[10px]" style={{ color: '#64748b' /* token-allow */ }}>
                No significant jumps this week
              </span>
            )}
          </div>
        </div>

        {/* Slipping / Fading Topics */}
        <div
          className="p-2.5 rounded-xl border"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.05)' /* token-allow */,
            borderColor: 'rgba(245, 158, 11, 0.15)' /* token-allow */,
          }}
        >
          <span
            className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 mb-1"
            style={{ color: '#fbbf24' /* token-allow */ }}
          >
            <AlertTriangle className="w-3 h-3" />
            Retention Slipping
          </span>
          <div className="flex flex-wrap gap-1">
            {report.skillsSlipping.length > 0 ? (
              report.skillsSlipping.map((s, idx) => (
                <span
                  key={idx}
                  className="text-[10px] px-2 py-0.5 rounded-md"
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.12)' /* token-allow */,
                    color: '#fde68a' /* token-allow */,
                  }}
                >
                  {s}
                </span>
              ))
            ) : (
              <span className="text-[10px]" style={{ color: '#64748b' /* token-allow */ }}>
                Zero skills decayed
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Encouragement Callout */}
      <div
        className="p-3 rounded-xl border flex items-center gap-2.5"
        style={{
          backgroundColor: 'rgba(168, 85, 247, 0.08)' /* token-allow */,
          borderColor: 'rgba(168, 85, 247, 0.2)' /* token-allow */,
        }}
      >
        <Sparkles
          className="w-4 h-4 flex-shrink-0"
          style={{ color: '#c084fc' /* token-allow */ }}
        />
        <p
          className="text-xs italic leading-relaxed"
          style={{ color: '#e9d5ff' /* token-allow */ }}
        >
          "{report.encouragement}"
        </p>
      </div>
    </div>
  )
}
