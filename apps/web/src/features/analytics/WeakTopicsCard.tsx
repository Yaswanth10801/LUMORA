import { AlertCircle, Zap, Brain } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { WeakTopicItem } from '../../services/analytics.service'

interface WeakTopicsCardProps {
  topics: WeakTopicItem[]
}

export function WeakTopicsCard({ topics }: WeakTopicsCardProps) {
  const navigate = useNavigate()

  const handlePractice = (topic: WeakTopicItem) => {
    // Navigate to tutor with targeted query or to practice page
    navigate(`/tutor?skill=${encodeURIComponent(topic.skillSlug)}&mode=REVIEW`)
  }

  if (!topics || topics.length === 0) {
    return (
      <section className="weak-topics" aria-label="Priority revision topics">
        <div className="weak-topics__head">
          <div className="weak-topics__title-group">
            <div
              className="weak-topics__icon"
              style={{
                backgroundColor: 'rgb(var(--bg-success-subtle))',
                color: 'rgb(var(--text-success))',
              }}
            >
              <Brain style={{ width: 18, height: 18 }} />
            </div>
            <div>
              <h3 className="study-heatmap__title">Weak Topics & Priority Revision</h3>
              <p className="study-heatmap__desc">
                No critical weak areas detected. All active skills are proficient!
              </p>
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
                          width: `${Math.max(5, t.score)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                    <span className="weak-topics__pct">{t.score}%</span>
                  </div>
                </div>

                <button
                  onClick={() => handlePractice(t)}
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
