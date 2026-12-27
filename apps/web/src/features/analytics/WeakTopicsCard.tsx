import { AlertCircle, Zap, Brain, CheckCircle2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import type { WeakTopicItem } from '../../services/analytics.service'

interface WeakTopicsCardProps {
  topics: WeakTopicItem[]
}

export function WeakTopicsCard({ topics }: WeakTopicsCardProps) {
  const navigate = useNavigate()

  const handlePractice = (topic: WeakTopicItem) => {
    // Navigate to tutor with targeted query or to practice page
    void navigate(`/tutor?skill=${encodeURIComponent(topic.skillSlug)}&mode=REVIEW`)
  }

  if (topics.length === 0) {
    return (
      <section className="weak-topics" aria-label="Priority revision topics">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
            gap: '20px',
          }}
        >
          <div className="weak-topics__head">
            <div className="weak-topics__title-group">
              <div
                className="weak-topics__icon"
                style={{
                  backgroundColor: 'rgb(var(--bg-success-subtle))',
                  color: 'rgb(var(--text-success))',
                  border: '1px solid rgb(var(--border-success-subtle))',
                }}
              >
                <Brain style={{ width: 18, height: 18 }} />
              </div>
              <div>
                <h3 className="study-heatmap__title">Weak Topics & Priority Revision</h3>
                <p className="study-heatmap__desc">
                  Ranked by mastery gap and spaced retention decay
                </p>
              </div>
            </div>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                backgroundColor: 'rgb(var(--bg-success-subtle))',
                color: 'rgb(var(--text-success))',
                border: '1px solid rgb(var(--border-success-subtle))',
              }}
            >
              ✦ 0 Critical Gaps
            </span>
          </div>

          <div
            style={{
              padding: '28px 24px',
              borderRadius: '16px',
              background:
                'linear-gradient(135deg, rgb(var(--bg-success-subtle) / 0.55) 0%, rgb(var(--bg-info-subtle) / 0.35) 100%)',
              border: '1px solid rgb(var(--border-success-subtle))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: '14px',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '16px',
                backgroundColor: 'rgb(var(--bg-success-subtle))',
                border: '1px solid rgb(var(--border-success))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'rgb(var(--text-success))',
              }}
            >
              <CheckCircle2 style={{ width: '24px', height: '24px' }} />
            </div>

            <div>
              <h4
                style={{
                  fontSize: '1.0625rem',
                  lineHeight: '1.5rem',
                  fontWeight: 600,
                  color: 'rgb(var(--text-primary))',
                  margin: '0 0 6px 0',
                }}
              >
                All Tracked Skills Are Proficient
              </h4>
              <p
                style={{
                  fontSize: '0.8125rem',
                  color: 'rgb(var(--text-secondary))',
                  margin: 0,
                  maxWidth: '380px',
                  lineHeight: 1.5,
                }}
              >
                Your cognitive learner model has detected zero critical forgetting triggers. All
                active curriculum skills are meeting or exceeding mastery thresholds.
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                justifyContent: 'center',
                marginTop: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  fontVariantNumeric: 'tabular-nums',
                  padding: '4px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  border: '1px solid rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                100% Health
              </span>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  padding: '4px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  border: '1px solid rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Zero Retention Blockers
              </span>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  padding: '4px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  border: '1px solid rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Spaced Recall Ready
              </span>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="weak-topics" aria-label="Priority revision topics">
      <div>
        <div className="weak-topics__head">
          <div className="weak-topics__title-group">
            <div className="weak-topics__icon">
              <AlertCircle style={{ width: 18, height: 18 }} />
            </div>
            <div>
              <h3 className="study-heatmap__title">Priority Revision Topics</h3>
              <p className="study-heatmap__desc">
                Ranked by mastery gap and time since last practice
              </p>
            </div>
          </div>

          <span className="study-heatmap__badge-hours">
            {topics.length} {topics.length === 1 ? 'topic' : 'topics'} need review
          </span>
        </div>

        <div className="weak-topics__list" style={{ marginTop: '16px' }}>
          {topics.map((t, idx) => {
            const isFading = t.decayDays >= 14
            const barColor =
              t.score < 40
                ? 'rgb(var(--text-danger))'
                : t.score < 70
                  ? 'rgb(var(--text-warning))'
                  : 'rgb(var(--text-brand))'

            return (
              <div
                key={t.skillSlug || idx}
                className="weak-topics__item"
                style={isFading ? { borderColor: 'rgb(var(--border-danger-subtle))' } : undefined}
              >
                <div className="weak-topics__item-info">
                  <div className="weak-topics__item-top">
                    <span className="weak-topics__item-name">{t.skillName}</span>
                    {isFading && (
                      <span className="weak-topics__decay-tag">{t.decayDays}d untouched</span>
                    )}
                  </div>

                  <p className="weak-topics__item-rec">{t.recommendation}</p>

                  <div className="weak-topics__bar-wrap">
                    <div className="weak-topics__bar-track">
                      <div
                        className="weak-topics__bar-fill"
                        style={{
                          width: `${String(Math.max(5, t.score))}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                    <span className="weak-topics__pct">{t.score}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handlePractice(t)
                  }}
                  className="weak-topics__btn"
                  title="Start a focused review session"
                >
                  <Zap style={{ width: 13, height: 13 }} />
                  <span>Practise</span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
