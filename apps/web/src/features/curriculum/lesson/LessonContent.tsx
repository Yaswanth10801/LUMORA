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
  const scorePercent = Math.round((correctCount / quizQuestions.length) * 100)

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Tabs */}
      <div
        className="flex items-center justify-between border-b pb-1"
        style={{ borderColor: 'rgb(var(--border-subtle))' }}
      >
        <div className="flex items-center space-x-2">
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
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all ${
                  isActive ? 'shadow-xs' : 'hover:opacity-80'
                }`}
                style={{
                  backgroundColor: isActive ? 'rgb(var(--bg-surface))' : 'transparent',
                  color: isActive ? 'rgb(var(--text-brand))' : 'rgb(var(--text-secondary))',
                  border: isActive
                    ? '1px solid rgb(var(--border-subtle))'
                    : '1px solid transparent',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {activeSubTab === 'NOTES' && notesSavedAlert && (
          <span
            className="text-[11px] font-mono animate-pulse mr-2 font-medium"
            style={{ color: 'rgb(var(--text-success))' }}
          >
            ✓ Auto-saved
          </span>
        )}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeSubTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* About this lesson */}
          <div className="space-y-2.5">
            <h2
              className="text-base font-bold tracking-tight"
              style={{ color: 'rgb(var(--text-primary))' }}
            >
              About this lesson
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'rgb(var(--text-secondary))' }}>
              {summaryText}
            </p>
          </div>

          {/* What you'll learn */}
          <div className="space-y-3">
            <h3
              className="text-sm font-bold uppercase tracking-wider"
              style={{ color: 'rgb(var(--text-secondary))' }}
            >
              What you&apos;ll learn
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {learningObjectives.map((obj) => (
                <div
                  key={obj}
                  className="flex items-start gap-2.5 p-3 rounded-xl border text-xs"
                  style={{
                    backgroundColor: 'rgb(var(--bg-surface))',
                    borderColor: 'rgb(var(--border-subtle))',
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  <div
                    className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: 'rgb(var(--bg-success-subtle))',
                      color: 'rgb(var(--text-success))',
                    }}
                  >
                    <Check className="w-3 h-3" />
                  </div>
                  <span className="font-medium leading-normal">{obj}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Associated Topics */}
          <div className="space-y-2.5 pt-2">
            <span
              className="text-xs font-bold uppercase tracking-wider block"
              style={{ color: 'rgb(var(--text-tertiary))' }}
            >
              Topic Taxonomy
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {skillTags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-lg text-xs font-medium border"
                  style={{
                    backgroundColor: 'rgb(var(--bg-sunken))',
                    borderColor: 'rgb(var(--border-subtle))',
                    color: 'rgb(var(--text-secondary))',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSCRIPT */}
      {activeSubTab === 'TRANSCRIPT' && (
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'rgb(var(--text-secondary))' }}
            />
            <input
              type="text"
              value={transcriptSearch}
              onChange={(e) => {
                setTranscriptSearch(e.target.value)
              }}
              placeholder="Search transcript keywords..."
              className="w-full border rounded-xl pl-9 pr-8 py-2 text-xs focus:outline-none transition-all"
              style={{
                backgroundColor: 'rgb(var(--bg-surface))',
                borderColor: 'rgb(var(--border-subtle))',
                color: 'rgb(var(--text-primary))',
              }}
            />
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {filteredSegments.map((seg, idx) => {
              const isActive = activeSegmentIndex === idx
              return (
                <div
                  key={seg.id}
                  onClick={() => {
                    onSeek(seg.start, idx)
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer group flex items-start justify-between gap-3 ${
                    isActive ? 'shadow-xs' : 'hover:opacity-90'
                  }`}
                  style={{
                    backgroundColor: isActive
                      ? 'rgb(var(--bg-brand-subtle))'
                      : 'rgb(var(--bg-surface))',
                    borderColor: isActive
                      ? 'rgb(var(--border-brand))'
                      : 'rgb(var(--border-subtle))',
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border"
                        style={{
                          backgroundColor: 'rgb(var(--bg-sunken))',
                          borderColor: 'rgb(var(--border-subtle))',
                          color: 'rgb(var(--text-brand))',
                        }}
                      >
                        {formatTime(seg.start)}
                      </span>
                      <span
                        className="text-xs font-bold"
                        style={{ color: 'rgb(var(--text-primary))' }}
                      >
                        {seg.topic}
                      </span>
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'rgb(var(--text-secondary))' }}
                    >
                      {seg.text}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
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
                      className="p-1 rounded hover:bg-black/10 transition-colors"
                      title="Copy segment text"
                    >
                      {copiedIndex === idx ? (
                        <Check className="w-3 h-3 text-success" />
                      ) : (
                        <Copy className="w-3 h-3 text-secondary" />
                      )}
                    </button>
                    <Play className="w-3.5 h-3.5 text-brand fill-current" />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PRACTICE QUIZ */}
      {activeSubTab === 'QUIZ' && (
        <div className="space-y-5">
          {quizSubmitted && (
            <div
              className="p-4 rounded-2xl border flex items-center justify-between"
              style={{
                backgroundColor:
                  scorePercent >= 70
                    ? 'rgb(var(--bg-success-subtle))'
                    : 'rgb(var(--bg-warning-subtle))',
                borderColor:
                  scorePercent >= 70 ? 'rgb(var(--border-success))' : 'rgb(var(--border-warning))',
              }}
            >
              <div>
                <span
                  className="text-xs font-bold block"
                  style={{ color: 'rgb(var(--text-primary))' }}
                >
                  Lesson Quiz Completed
                </span>
                <span className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
                  Score: {correctCount} / {quizQuestions.length} ({scorePercent}%)
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onResetQuiz}
                className="rounded-xl text-xs font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry Quiz</span>
              </Button>
            </div>
          )}

          <div className="space-y-4">
            {quizQuestions.map((q, qIndex) => {
              const selectedOpt = userAnswers[q.id]
              const isCorrect = selectedOpt === q.correctIndex

              return (
                <div
                  key={q.id}
                  className="p-4 rounded-2xl border space-y-3"
                  style={{
                    backgroundColor: 'rgb(var(--bg-surface))',
                    borderColor: 'rgb(var(--border-subtle))',
                  }}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className="text-xs font-mono font-bold px-1.5 py-0.5 rounded border"
                      style={{
                        backgroundColor: 'rgb(var(--bg-sunken))',
                        borderColor: 'rgb(var(--border-subtle))',
                        color: 'rgb(var(--text-secondary))',
                      }}
                    >
                      Q{qIndex + 1}
                    </span>
                    <span
                      className="text-xs font-bold leading-normal"
                      style={{ color: 'rgb(var(--text-primary))' }}
                    >
                      {q.question}
                    </span>
                  </div>

                  {/* Options */}
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => {
                      const isChosen = selectedOpt === optIdx
                      let optBg = 'rgb(var(--bg-surface))'
                      let optBorder = 'rgb(var(--border-subtle))'

                      if (quizSubmitted) {
                        if (optIdx === q.correctIndex) {
                          optBg = 'rgb(var(--bg-success-subtle))'
                          optBorder = 'rgb(var(--border-success))'
                        } else if (isChosen && !isCorrect) {
                          optBg = 'rgb(var(--bg-danger-subtle))'
                          optBorder = 'rgb(var(--border-danger))'
                        }
                      } else if (isChosen) {
                        optBg = 'rgb(var(--bg-brand-subtle))'
                        optBorder = 'rgb(var(--border-brand))'
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={quizSubmitted}
                          onClick={() => {
                            onSelectQuizOption(q.id, optIdx)
                          }}
                          className="w-full text-left p-2.5 rounded-xl border text-xs font-medium transition-all flex items-center justify-between gap-2"
                          style={{
                            backgroundColor: optBg,
                            borderColor: optBorder,
                            color: 'rgb(var(--text-primary))',
                          }}
                        >
                          <span>{opt}</span>
                          {quizSubmitted && optIdx === q.correctIndex && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
                          )}
                        </button>
                      )
                    })}
                  </div>

                  {/* Explanation */}
                  {quizSubmitted && (
                    <div
                      className="p-2.5 rounded-xl border text-xs leading-relaxed"
                      style={{
                        backgroundColor: 'rgb(var(--bg-sunken))',
                        borderColor: 'rgb(var(--border-subtle))',
                        color: 'rgb(var(--text-secondary))',
                      }}
                    >
                      <strong className="text-primary font-semibold">Explanation: </strong>
                      {q.explanation}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {!quizSubmitted && (
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={onSubmitQuiz}
                disabled={Object.keys(userAnswers).length < quizQuestions.length}
                className="rounded-xl text-xs font-semibold px-4 py-2"
              >
                Submit Practice Quiz
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PERSONAL NOTES */}
      {activeSubTab === 'NOTES' && (
        <div className="space-y-3">
          <textarea
            value={notesText}
            onChange={(e) => {
              onChangeNotes(e.target.value)
            }}
            rows={12}
            placeholder="Write key architectural takeaways, dev tips, or personal notes here (auto-saved)..."
            className="w-full border rounded-2xl p-4 text-xs font-mono leading-relaxed focus:outline-none transition-all shadow-inner"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-primary))',
            }}
          />
        </div>
      )}
    </div>
  )
}
