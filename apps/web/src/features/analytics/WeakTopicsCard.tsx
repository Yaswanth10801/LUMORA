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
      <div
        className="p-5 rounded-2xl border"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.65)' /* token-allow */,
          borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */,
          backdropFilter: 'blur(16px)',
        }}
      >
        <div className="flex items-center gap-2.5 mb-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.15)' /* token-allow */,
              color: '#34d399' /* token-allow */,
            }}
          >
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: '#f8fafc' /* token-allow */ }}>
              Weak Topics & Priority Revision
            </h3>
            <p className="text-[11px]" style={{ color: '#94a3b8' /* token-allow */ }}>
              No critical weak areas detected. All active skills are proficient!
            </p>
          </div>
        </div>
      </div>
    )
  }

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
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.15)' /* token-allow */,
                color: '#f87171' /* token-allow */,
              }}
            >
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: '#f8fafc' /* token-allow */ }}>
                Priority Revision Topics
              </h3>
              <p className="text-[11px]" style={{ color: '#94a3b8' /* token-allow */ }}>
                Ranked by mastery gap and time since last practice
              </p>
            </div>
          </div>

          <span
            className="text-[10px] font-mono px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.06)' /* token-allow */,
              color: '#94a3b8' /* token-allow */,
            }}
          >
            {topics.length} topics need review
          </span>
        </div>

        <div className="space-y-3">
          {topics.map((t, idx) => {
            const isFading = t.decayDays >= 14
            return (
              <div
                key={t.skillSlug || idx}
                className="p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors hover:border-white/20"
                style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.5)' /* token-allow */,
                  borderColor: isFading
                    ? 'rgba(239, 68, 68, 0.25)' /* token-allow */
                    : 'rgba(255, 255, 255, 0.06)' /* token-allow */,
                }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="text-xs font-bold truncate"
                      style={{ color: '#f1f5f9' /* token-allow */ }}
                    >
                      {t.skillName}
                    </span>
                    {isFading && (
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.2 rounded"
                        style={{
                          backgroundColor: 'rgba(239, 68, 68, 0.2)' /* token-allow */,
                          color: '#fca5a5' /* token-allow */,
                        }}
                      >
                        {t.decayDays}d untouched
                      </span>
                    )}
                  </div>

                  <p
                    className="text-[11px] leading-tight line-clamp-1 mb-2"
                    style={{ color: '#94a3b8' /* token-allow */ }}
                  >
                    {t.recommendation}
                  </p>

                  {/* Mastery Progress Bar */}
                  <div className="flex items-center gap-2">
                    <div
                      className="flex-1 h-1.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */ }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(5, t.score)}%`,
                          backgroundColor:
                            t.score < 40
                              ? '#ef4444' /* token-allow */
                              : t.score < 70
                                ? '#f59e0b' /* token-allow */
                                : '#38bdf8' /* token-allow */,
                        }}
                      />
                    </div>
                    <span
                      className="text-[10px] font-mono font-bold flex-shrink-0"
                      style={{ color: '#cbd5e1' /* token-allow */ }}
                    >
                      {t.score}%
                    </span>
                  </div>
                </div>

                {/* Practise Button */}
                <button
                  onClick={() => handlePractice(t)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold flex-shrink-0 transition-transform hover:scale-105 active:scale-95"
                  style={{
                    backgroundColor: 'rgba(56, 189, 248, 0.15)' /* token-allow */,
                    color: '#38bdf8' /* token-allow */,
                    border: '1px solid rgba(56, 189, 248, 0.3)' /* token-allow */,
                    cursor: 'pointer',
                  }}
                  title="Start a focused 5-minute review session"
                >
                  <Zap className="w-3 h-3" />
                  <span>Practise</span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
