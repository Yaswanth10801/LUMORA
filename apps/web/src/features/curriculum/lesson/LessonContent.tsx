import { Button } from '@lumora/ui'
import {
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  Play,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { TutorMarkdown } from '../../../components/tutor/TutorMarkdown'

import type { LabDetails, QuizQuestion, TranscriptSegment } from './types'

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
  labDetails?: LabDetails
  initialTab?: 'OVERVIEW' | 'TRANSCRIPT' | 'QUIZ' | 'NOTES' | 'LAB'
  onSeek: (seconds: number, segmentIdx?: number) => void
  onSelectQuizOption: (qId: string, optIdx: number) => void
  onSubmitQuiz: () => void
  onResetQuiz: () => void
  onChangeNotes: (text: string) => void
  onReanalyzeTranscript?: () => void
  onSaveNotesToWorkspace?: () => void
  onCompleteLab?: () => void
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
  labDetails,
  initialTab,
  onSeek,
  onSelectQuizOption,
  onSubmitQuiz,
  onResetQuiz,
  onChangeNotes,
  onReanalyzeTranscript,
  onSaveNotesToWorkspace,
  onCompleteLab,
}: LessonContentProps) {
  const [activeSubTab, setActiveSubTab] = useState<
    'OVERVIEW' | 'TRANSCRIPT' | 'QUIZ' | 'NOTES' | 'LAB'
  >(initialTab ?? 'OVERVIEW')

  useEffect(() => {
    if (initialTab) {
      setActiveSubTab(initialTab)
    }
  }, [initialTab])
  const [notesViewMode, setNotesViewMode] = useState<'RENDERED' | 'EDIT'>('RENDERED')
  const [transcriptSearch, setTranscriptSearch] = useState('')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({})
  const [completedChecks, setCompletedChecks] = useState<Record<number, boolean>>({})

  const handleCopyCommand = (cmd: string) => {
    void navigator.clipboard.writeText(cmd)
    setCopiedCommand(cmd)
    setTimeout(() => {
      setCopiedCommand(null)
    }, 2000)
  }

  const toggleStep = (stepNum: number) => {
    setCompletedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }))
  }

  const toggleCheck = (idx: number) => {
    setCompletedChecks((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div className="lesson-tabs" role="tablist" aria-label="Lesson content sections">
          {[
            { key: 'OVERVIEW', label: 'Overview & Objectives', icon: Sparkles },
            { key: 'TRANSCRIPT', label: 'Interactive Transcript', icon: FileText },
            { key: 'LAB', label: 'Hands-on Lab', icon: Terminal },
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
                id={`tab-${tab.key}`}
                role="tab"
                aria-selected={isActive}
                aria-controls={`panel-${tab.key}`}
                tabIndex={isActive ? 0 : -1}
                type="button"
                onClick={() => {
                  setActiveSubTab(tab.key as typeof activeSubTab)
                }}
                className={`lesson-tab-btn ${isActive ? 'lesson-tab-btn--active' : ''}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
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
        <div
          className="lesson-panel-card"
          role="tabpanel"
          id="panel-OVERVIEW"
          aria-labelledby="tab-OVERVIEW"
          tabIndex={0}
        >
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
        <div
          className="lesson-panel-card"
          role="tabpanel"
          id="panel-TRANSCRIPT"
          aria-labelledby="tab-TRANSCRIPT"
          tabIndex={0}
        >
          <div style={{ position: 'relative', width: '100%' }}>
            <Search
              className="w-4 h-4"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'rgb(var(--text-secondary))',
              }}
            />
            <input
              id="transcript-search-input"
              type="text"
              value={transcriptSearch}
              onChange={(e) => {
                setTranscriptSearch(e.target.value)
              }}
              placeholder="Search transcript keywords..."
              aria-label="Search transcript keywords"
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
                  role="button"
                  tabIndex={0}
                  aria-label={`Jump to ${formatTime(seg.start)}: ${seg.topic}`}
                  onClick={() => {
                    onSeek(seg.start, idx)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault()
                      onSeek(seg.start, idx)
                    }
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

      {/* TAB: HANDS-ON LAB */}
      {activeSubTab === 'LAB' && (
        <div
          className="lesson-panel-card"
          role="tabpanel"
          id="panel-LAB"
          aria-labelledby="tab-LAB"
          tabIndex={0}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '0.725rem',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: 'rgb(var(--bg-brand-primary) / 0.15)',
                  color: 'rgb(var(--text-brand))',
                  border: '1px solid rgb(var(--bg-brand-primary) / 0.3)',
                }}
              >
                {labDetails?.phaseLabel ?? 'Hands-On Practice Drill'}
              </span>
            </div>
            <h2 className="lesson-section-title">
              {labDetails?.title ?? 'Interactive Implementation Challenge'}
            </h2>
            <p className="lesson-prose">
              {labDetails?.scenario ??
                'Apply the core architectural principles covered in this lesson. Follow the procedural steps, execute the commands in your local workspace or terminal, and verify your results against the criteria checklist.'}
            </p>
          </div>

          {/* Hero Launch Card for Live Lab Environment */}
          <div className="lesson-lab-hero">
            <div className="lesson-lab-hero__content">
              <div className="lesson-lab-hero__badge">
                <Globe className="w-3.5 h-3.5" />
                <span>Live Interactive Sandbox</span>
              </div>
              <h3 className="lesson-lab-hero__title">Launch Online Interactive Lab Environment</h3>
              <p className="lesson-lab-hero__desc">
                Step into live virtual machines, remote interactive terminals, and curated sandbox
                environments directly matching this curriculum topic.
              </p>
            </div>
            {labDetails?.directLaunchUrl && (
              <a
                href={labDetails.directLaunchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="lesson-lab-hero__btn"
              >
                <span>Launch Interactive Lab</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>

          {/* Real Online Interactive Platforms Grid */}
          {labDetails?.externalPlatforms && labDetails.externalPlatforms.length > 0 && (
            <div className="lesson-lab-platforms-section">
              <div className="lesson-lab-platforms-header">
                <Compass className="w-4 h-4" />
                <span className="lesson-lab-platforms-title">
                  Curated Interactive Lab Websites ({String(labDetails.externalPlatforms.length)})
                </span>
              </div>
              <div className="lesson-lab-platforms-grid">
                {labDetails.externalPlatforms.map((plat) => (
                  <a
                    key={plat.name}
                    href={plat.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lesson-lab-platform-card"
                  >
                    <div className="lesson-lab-platform-card__top">
                      <span className="lesson-lab-platform-card__name">{plat.name}</span>
                      {plat.badge && (
                        <span className="lesson-lab-platform-card__badge">{plat.badge}</span>
                      )}
                    </div>
                    <p className="lesson-lab-platform-card__desc">{plat.description}</p>
                    <div className="lesson-lab-platform-card__cta">
                      <span>Enter {plat.name}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Interactive Steps */}
          {labDetails?.steps && labDetails.steps.length > 0 && (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '6px' }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: '0.825rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Procedural Lab Tasks ({String(labDetails.steps.length)})
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {labDetails.steps.map((st) => {
                  const isDone = Boolean(completedSteps[st.stepNumber])
                  return (
                    <div
                      key={st.stepNumber}
                      style={{
                        padding: '16px 20px',
                        borderRadius: '16px',
                        background: isDone
                          ? 'rgb(var(--bg-success-subtle))'
                          : 'rgb(var(--bg-surface))',
                        border: isDone
                          ? '1px solid rgb(var(--border-success-subtle))'
                          : '1px solid rgb(var(--border-subtle))',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              toggleStep(st.stepNumber)
                            }}
                            style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: '8px',
                              border: isDone ? 'none' : '1.5px solid rgb(var(--border-default))',
                              background: isDone ? 'rgb(var(--success-500))' : 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              color: 'rgb(var(--text-on-brand))',
                              transition: 'all 0.15s ease',
                              flexShrink: 0,
                            }}
                            aria-label={`Toggle task step ${String(st.stepNumber)}`}
                          >
                            {isDone && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '0.9rem',
                              color: isDone
                                ? 'rgb(var(--text-success))'
                                : 'rgb(var(--text-primary))',
                              textDecoration: isDone ? 'line-through' : 'none',
                            }}
                          >
                            Step {st.stepNumber}: {st.instruction}
                          </span>
                        </div>
                      </div>

                      {st.commandSnippet && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            background: 'rgb(var(--bg-sunken))',
                            border: '1px solid rgb(var(--border-default) / 0.4)',
                            fontFamily: 'var(--font-mono, monospace)',
                            fontSize: '0.82rem',
                            color: 'rgb(var(--text-primary))',
                            overflowX: 'auto',
                            gap: '12px',
                          }}
                        >
                          <code style={{ wordBreak: 'break-all' }}>{st.commandSnippet}</code>
                          <button
                            type="button"
                            onClick={() => {
                              if (st.commandSnippet) handleCopyCommand(st.commandSnippet)
                            }}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color:
                                copiedCommand === st.commandSnippet
                                  ? 'rgb(var(--text-success))'
                                  : 'rgb(var(--text-secondary))',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                            aria-label="Copy code or command snippet"
                          >
                            {copiedCommand === st.commandSnippet ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Verification Checklist */}
          {labDetails?.verificationChecklist && labDetails.verificationChecklist.length > 0 && (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: '0.825rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Verification Criteria
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {labDetails.verificationChecklist.map((crit, cIdx) => {
                  const checked = Boolean(completedChecks[cIdx])
                  return (
                    <label
                      key={cIdx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 14px',
                        borderRadius: '12px',
                        background: 'rgb(var(--bg-sunken) / 0.5)',
                        border: '1px solid rgb(var(--border-subtle))',
                        fontSize: '0.85rem',
                        color: checked ? 'rgb(var(--text-success))' : 'rgb(var(--text-secondary))',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          toggleCheck(cIdx)
                        }}
                        style={{
                          accentColor: 'rgb(var(--success-500))',
                          width: '16px',
                          height: '16px',
                        }}
                      />
                      <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>
                        {crit}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          )}

          {onCompleteLab && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '12px' }}>
              <Button
                variant="primary"
                size="sm"
                onClick={onCompleteLab}
                style={{
                  borderRadius: '12px',
                  padding: '10px 22px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Lab Challenge Complete</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRACTICE QUIZ */}
      {activeSubTab === 'QUIZ' && (
        <div
          className="lesson-panel-card"
          role="tabpanel"
          id="panel-QUIZ"
          aria-labelledby="tab-QUIZ"
          tabIndex={0}
        >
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
        <div
          className="lesson-panel-card"
          role="tabpanel"
          id="panel-NOTES"
          aria-labelledby="tab-NOTES"
          tabIndex={0}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <h2 className="lesson-section-title">Core Study Notes & Analysis</h2>
                <p className="lesson-prose" style={{ margin: 0 }}>
                  High-fidelity technical notes synthesized from real video transcripts and
                  technical lectures.
                </p>
              </div>

              {/* Action Toolbar */}
              <div className="lesson-notes-toolbar">
                <div className="lesson-notes-toggle-group">
                  <button
                    type="button"
                    onClick={() => {
                      setNotesViewMode('RENDERED')
                    }}
                    className={`lesson-notes-mode-btn ${notesViewMode === 'RENDERED' ? 'active' : ''}`}
                    aria-label="View formatted study guide"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Formatted View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotesViewMode('EDIT')
                    }}
                    className={`lesson-notes-mode-btn ${notesViewMode === 'EDIT' ? 'active' : ''}`}
                    aria-label="Edit markdown notes"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Markdown</span>
                  </button>
                </div>

                {onReanalyzeTranscript && (
                  <button
                    type="button"
                    onClick={onReanalyzeTranscript}
                    className="lesson-notes-action-btn"
                    title="Re-run deep technical analysis of video transcript"
                  >
                    <Zap className="w-3.5 h-3.5" style={{ color: 'rgb(var(--text-warning))' }} />
                    <span>Re-Analyze Transcript</span>
                  </button>
                )}

                {onSaveNotesToWorkspace && (
                  <button
                    type="button"
                    onClick={onSaveNotesToWorkspace}
                    className="lesson-notes-action-btn lesson-notes-action-btn--primary"
                    title="Save notes to your permanent Workspace"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save to Workspace</span>
                  </button>
                )}
              </div>
            </div>

            {notesSavedAlert && (
              <div className="lesson-notes-alert">
                <Check className="w-3.5 h-3.5" />
                <span>Notes successfully saved and synced to your Workspace!</span>
              </div>
            )}
          </div>

          {notesViewMode === 'RENDERED' ? (
            <div className="lesson-notes-rendered-container">
              <TutorMarkdown content={notesText} />
            </div>
          ) : (
            <textarea
              id="lesson-notes-textarea"
              aria-label="My Review & Architectural Notes"
              value={notesText}
              onChange={(e) => {
                onChangeNotes(e.target.value)
              }}
              rows={16}
              placeholder="Write key architectural takeaways, code snippets, or notes here..."
              className="lesson-notes-editor"
            />
          )}
        </div>
      )}
    </div>
  )
}
