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
    <section className="weekly-report" aria-label="AI Weekly Performance Report">
      {/* Header */}
      <div className="weekly-report__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="weekly-report__icon">
            <Sparkles style={{ width: 18, height: 18 }} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3 className="study-heatmap__title">AI Weekly Report</h3>
              <span
                style={{
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  background: 'rgb(var(--bg-ai-subtle))',
                  color: 'rgb(var(--text-ai))',
                  border: '1px solid rgb(var(--border-ai-subtle))',
                }}
              >
                Personalized
              </span>
            </div>
            <p className="study-heatmap__desc">
              Week of {startDate} – {endDate}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="study-heatmap__badge-hours" style={{ color: 'rgb(var(--text-brand))' }}>
            {report.hoursInvested} hrs studied
          </span>
          <span
            className="study-heatmap__badge-hours"
            style={{ color: 'rgb(var(--text-success))' }}
          >
            {report.quizAccuracy}% quiz avg
          </span>
        </div>
      </div>

      {/* Summary Narrative */}
      <div className="weekly-report__summary">{report.summary}</div>

      {/* Specific Signals: Improved & Slipping */}
      <div className="weekly-report__grid">
        {/* Improved Topics */}
        <div className="weekly-report__signal weekly-report__signal-improved">
          <span
            style={{
              fontSize: '0.6875rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'rgb(var(--text-success))',
            }}
          >
            <CheckCircle2 style={{ width: 14, height: 14 }} />
            Skills Advanced
          </span>
          <div className="weekly-report__tags">
            {report.skillsImproved.length > 0 ? (
              report.skillsImproved.map((s, idx) => (
                <span key={idx} className="weekly-report__tag">
                  {s}
                </span>
              ))
            ) : (
              <span style={{ fontSize: '0.6875rem', color: 'rgb(var(--text-tertiary))' }}>
                No significant jumps this week
              </span>
            )}
          </div>
        </div>

        {/* Slipping / Fading Topics */}
        <div className="weekly-report__signal weekly-report__signal-slipping">
          <span
            style={{
              fontSize: '0.6875rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'rgb(var(--text-warning))',
            }}
          >
            <AlertTriangle style={{ width: 14, height: 14 }} />
            Retention Slipping
          </span>
          <div className="weekly-report__tags">
            {report.skillsSlipping.length > 0 ? (
              report.skillsSlipping.map((s, idx) => (
                <span key={idx} className="weekly-report__tag">
                  {s}
                </span>
              ))
            ) : (
              <span style={{ fontSize: '0.6875rem', color: 'rgb(var(--text-tertiary))' }}>
                Zero skills decayed
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Encouragement Callout */}
      <div className="weekly-report__encouragement">
        <Sparkles style={{ width: 16, height: 16, flex: 'none' }} />
        <span>"{report.encouragement}"</span>
      </div>
    </section>
  )
}
