import { Button } from '@lumora/ui'
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  HelpCircle,
  Play,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import type { QuizQuestion, TranscriptSegment } from './types'

export interface LessonContentProps {
  summaryText: string
  learningObjectives: string[]
  skillTags: string[]
  segments: TranscriptSegment[]
  activeSegmentIndex: number
  quizQuestions: QuizQuestion[]
  userAnswers: Record<string, number>
  quizSubmitted: boolean
  notesText: string
  notesSavedAlert: boolean
  onSeek: (seconds: number, segmentIdx?: number) => void
  onSelectQuizOption: (qId: string, optIdx: number) => void
  onSubmitQuiz: () => void
  onResetQuiz: () => void
  onChangeNotes: (text: string) => void
}

export function LessonContent({
  summaryText,
  learningObjectives,
  skillTags,
  segments,
  activeSegmentIndex,
  quizQuestions,
  userAnswers,
  quizSubmitted,
  notesText,
  notesSavedAlert,
  onSeek,
  onSelectQuizOption,
  onSubmitQuiz,
  onResetQuiz,
  onChangeNotes,
}: LessonContentProps) {
  const [activeSubTab, setActiveSubTab] = useState<'OVERVIEW' | 'TRANSCRIPT' | 'QUIZ' | 'NOTES'>(
    'OVERVIEW',
  )
  const [transcriptSearch, setTranscriptSearch] = useState('')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const filteredSegments = segments.filter((seg) => {
    if (!transcriptSearch.trim()) return true
    const q = transcriptSearch.toLowerCase()
    return seg.text.toLowerCase().includes(q) || seg.topic.toLowerCase().includes(q)
  })

  // Quiz score
  const correctCount = quizQuestions.reduce((acc, q) => {
    return userAnswers[q.id] === q.correctIndex ? acc + 1 : acc
  }, 0)
  const scorePercent =
    quizQuestions.length > 0 ? Math.round((correctCount / quizQuestions.length) * 100) : 0

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Sub-Navigation Tabs Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div className="lesson-tabs">
          {[
            { key: 'OVERVIEW', label: 'Overview & Objectives', icon: Sparkles },
            { key: 'TRANSCRIPT', label: 'Interactive Transcript', icon: FileText },
            {
              key: 'QUIZ',
              label: `Practice Quiz (${String(quizQuestions.length)})`,
              icon: HelpCircle,
            },
            { key: 'NOTES', label: 'My Notes', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon
            const isActive = activeSubTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveSubTab(tab.key as typeof activeSubTab)
                }}
                className={`lesson-tab-btn ${isActive ? 'lesson-tab-btn--active' : ''}`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {activeSubTab === 'NOTES' && notesSavedAlert && (
          <span
            style={{
              fontSize: '0.775rem',
              fontFamily: 'var(--font-mono, monospace)',
              fontWeight: 700,
              color: 'rgb(var(--text-success))',
              background: 'rgb(var(--bg-success-subtle))',
              padding: '4px 10px',
              borderRadius: '8px',
              border: '1px solid rgb(var(--border-success) / 0.3)',
            }}
          >
            ✓ Auto-saved
          </span>
        )}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeSubTab === 'OVERVIEW' && (
        <div className="lesson-panel-card">
          {/* About this lesson */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h2 className="lesson-section-title">About this lesson</h2>
            <p className="lesson-prose">{summaryText}</p>
          </div>

          {/* What you'll learn */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3
              style={{
                margin: 0,
                fontSize: '0.8rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              What you&apos;ll learn
            </h3>
            <ul className="lesson-objectives-list">
              {learningObjectives.map((obj) => (
                <li key={obj} className="lesson-objective-item">
                  <div className="lesson-objective-check">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Associated Topics */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Topic Taxonomy
            </span>
            <div className="lesson-tags-wrap">
              {skillTags.map((tag) => (
                <span key={tag} className="lesson-tag-chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSCRIPT */}
      {activeSubTab === 'TRANSCRIPT' && (
        <div className="lesson-panel-card">
          <div style={{ position: 'relative', width: '100%' }}>
            <Search
              className="w-4 h-4"
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'rgb(var(--text-secondary))',
              }}
            />
            <input
              type="text"
              value={transcriptSearch}
              onChange={(e) => {
                setTranscriptSearch(e.target.value)
              }}
              placeholder="Search transcript keywords..."
              style={{
                width: '100%',
                borderRadius: '12px',
                border: '1px solid rgb(var(--border-subtle))',
                backgroundColor: 'rgb(var(--bg-sunken))',
                color: 'rgb(var(--text-primary))',
                padding: '10px 14px 10px 38px',
                fontSize: '0.85rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              maxHeight: '520px',
              overflowY: 'auto',
              paddingRight: '6px',
            }}
          >
            {filteredSegments.map((seg, idx) => {
              const isActive = activeSegmentIndex === idx
              return (
                <div
                  key={seg.id}
                  onClick={() => {
                    onSeek(seg.start, idx)
                  }}
                  style={{
                    padding: '14px 18px',
                    borderRadius: '14px',
                    border: `1px solid ${isActive ? 'rgb(var(--border-brand))' : 'rgb(var(--border-subtle))'}`,
                    backgroundColor: isActive
                      ? 'rgb(var(--bg-brand-subtle))'
                      : 'rgb(var(--bg-surface))',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '14px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '0.725rem',
                          fontFamily: 'var(--font-mono, monospace)',
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: '6px',
                          border: '1px solid rgb(var(--border-subtle))',
                          backgroundColor: 'rgb(var(--bg-sunken))',
                          color: 'rgb(var(--text-brand))',
                        }}
                      >
                        {formatTime(seg.start)}
                      </span>
                      <span
                        style={{
                          fontSize: '0.825rem',
                          fontWeight: 700,
                          color: 'rgb(var(--text-primary))',
                        }}
                      >
                        {seg.topic}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.85rem',
                        lineHeight: 1.55,
                        color: 'rgb(var(--text-secondary))',
                      }}
                    >
                      {seg.text}
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void navigator.clipboard.writeText(seg.text)
                        setCopiedIndex(idx)
                        setTimeout(() => {
                          setCopiedIndex(null)
                        }, 1500)
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '4px',
                        color: 'rgb(var(--text-secondary))',
                      }}
                      title="Copy segment text"
                    >
                      {copiedIndex === idx ? (
                        <Check className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <Play
                      className="w-3.5 h-3.5"
                      style={{
                        color: 'rgb(var(--text-brand))',
                        fill: 'currentColor',
                        opacity: isActive ? 1 : 0.4,
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PRACTICE QUIZ */}
      {activeSubTab === 'QUIZ' && (
        <div className="lesson-panel-card">
          {quizSubmitted && (
            <div
              style={{
                padding: '16px 20px',
                borderRadius: '16px',
                border: `1px solid ${scorePercent >= 70 ? 'rgb(var(--border-success))' : 'rgb(var(--border-warning))'}`,
                backgroundColor:
                  scorePercent >= 70
                    ? 'rgb(var(--bg-success-subtle))'
                    : 'rgb(var(--bg-warning-subtle))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '0.9rem',
                    fontWeight: 800,
                    display: 'block',
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  Lesson Quiz Completed
                </span>
                <span
                  style={{
                    fontSize: '0.825rem',
                    color: 'rgb(var(--text-secondary))',
                    fontWeight: 600,
                  }}
                >
                  Score: {correctCount} / {quizQuestions.length} ({scorePercent}%)
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onResetQuiz}
                style={{
                  borderRadius: '10px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry Quiz</span>
              </Button>
            </div>
          )}

          <div className="lesson-quiz-list">
            {quizQuestions.map((q, qIndex) => {
              const selectedOpt = userAnswers[q.id]
              const isCorrect = selectedOpt === q.correctIndex

              return (
                <div key={q.id} className="lesson-quiz-question">
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontFamily: 'var(--font-mono, monospace)',
                        fontWeight: 800,
                        padding: '3px 8px',
                        borderRadius: '6px',
                        border: '1px solid rgb(var(--border-subtle))',
                        backgroundColor: 'rgb(var(--bg-sunken))',
                        color: 'rgb(var(--text-secondary))',
                        flexShrink: 0,
                      }}
                    >
                      Q{qIndex + 1}
                    </span>
                    <span
                      style={{
                        fontSize: '0.925rem',
                        fontWeight: 700,
                        lineHeight: 1.45,
                        color: 'rgb(var(--text-primary))',
                      }}
                    >
                      {q.question}
                    </span>
                  </div>

                  {/* Options */}
                  <div className="lesson-quiz-options">
                    {q.options.map((opt, optIdx) => {
                      const isChosen = selectedOpt === optIdx
                      let btnClass = 'lesson-quiz-option-btn'

                      if (quizSubmitted) {
                        if (optIdx === q.correctIndex) {
                          btnClass += ' lesson-quiz-option-btn--correct'
                        } else if (isChosen && !isCorrect) {
                          btnClass += ' lesson-quiz-option-btn--incorrect'
                        }
                      } else if (isChosen) {
                        btnClass += ' lesson-quiz-option-btn--selected'
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={quizSubmitted}
                          onClick={() => {
                            onSelectQuizOption(q.id, optIdx)
                          }}
                          className={btnClass}
                        >
                          <span style={{ flex: 1 }}>{opt}</span>
                          {quizSubmitted && optIdx === q.correctIndex && (
                            <CheckCircle2
                              className="w-4 h-4 flex-shrink-0"
                              style={{ color: 'rgb(var(--text-success))' }}
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>

                  {/* Explanation */}
                  {quizSubmitted && (
                    <div
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        backgroundColor: 'rgb(var(--bg-sunken))',
                        border: '1px solid rgb(var(--border-subtle))',
                        fontSize: '0.825rem',
                        lineHeight: 1.5,
                        color: 'rgb(var(--text-secondary))',
                      }}
                    >
                      <strong style={{ color: 'rgb(var(--text-primary))' }}>Explanation: </strong>
                      {q.explanation}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {!quizSubmitted && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '8px' }}>
              <Button
                variant="primary"
                size="sm"
                onClick={onSubmitQuiz}
                disabled={Object.keys(userAnswers).length < quizQuestions.length}
                style={{
                  borderRadius: '12px',
                  padding: '10px 22px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                Submit Practice Quiz
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PERSONAL NOTES */}
      {activeSubTab === 'NOTES' && (
        <div className="lesson-panel-card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <h2 className="lesson-section-title">My Review & Architectural Notes</h2>
            <p className="lesson-prose">
              Review notes synthesized by Lumora AI. Your changes are automatically persisted to
              browser storage.
            </p>
          </div>

          <textarea
            value={notesText}
            onChange={(e) => {
              onChangeNotes(e.target.value)
            }}
            rows={14}
            placeholder="Write key architectural takeaways, code snippets, or notes here..."
            className="lesson-notes-editor"
          />
        </div>
      )}
    </div>
  )
}
