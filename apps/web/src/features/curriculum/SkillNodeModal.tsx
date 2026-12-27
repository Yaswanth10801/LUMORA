import {
  X,
  CheckCircle2,
  Lock,
  Sparkles,
  ExternalLink,
  Flame,
  Clock,
  Layers,
  Award,
  Play,
  HelpCircle,
  ChevronRight,
  BookOpen,
  Zap,
  Video,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  type PersonalizedSkillNode,
  type MappedResourceItem,
  skillGraphService,
} from '../../services/skill-graph.service'

interface SkillNodeModalProps {
  skill: PersonalizedSkillNode | null
  onClose: () => void
  onMasteryUpdated?: (newlyUnlocked?: string[]) => void
  onSelectSkill?: (slug: string) => void
}

export function SkillNodeModal({
  skill,
  onClose,
  onMasteryUpdated,
  onSelectSkill,
}: SkillNodeModalProps) {
  const navigate = useNavigate()
  const panelRef = useRef<HTMLDivElement>(null)
  const [resources, setResources] = useState<MappedResourceItem[]>([])
  const [loadingResources, setLoadingResources] = useState(false)
  const [updatingMastery, setUpdatingMastery] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  // Diagnostic Quiz State
  const [showDiagnostic, setShowDiagnostic] = useState(false)
  const [quizSelectedOption, setQuizSelectedOption] = useState<number | null>(null)
  const [quizSubmitted, setQuizSubmitted] = useState(false)
  const [quizPassed, setQuizPassed] = useState(false)

  useEffect(() => {
    if (!skill) return
    let isCancelled = false
    setLoadingResources(true)
    setFeedbackMessage(null)
    setShowDiagnostic(false)
    setQuizSelectedOption(null)
    setQuizSubmitted(false)

    skillGraphService
      .getSkillResources(skill.slug)
      .then((data) => {
        if (!isCancelled) {
          setResources(data)
          setLoadingResources(false)
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          console.error('Failed to load skill resources:', err)
          setLoadingResources(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [skill])

  if (!skill) return null

  const handleTestMastery = async (isCorrect: boolean) => {
    setUpdatingMastery(true)
    try {
      const res = await skillGraphService.updateMastery(skill.slug, isCorrect, 0.85)
      const unlocked = res.newlyUnlockedSkills ?? []

      if (unlocked.length > 0) {
        setFeedbackMessage(
          `🎉 Great job! Mastery increased to ${String(Math.round(res.mastery * 100))}% and unlocked ${String(unlocked.length)} new concept(s): ${unlocked.join(', ')}!`,
        )
      } else {
        setFeedbackMessage(
          isCorrect
            ? `Mastery updated to ${String(Math.round(res.mastery * 100))}% (${res.status}).`
            : `Review logged. Current mastery: ${String(Math.round(res.mastery * 100))}%.`,
        )
      }
      onMasteryUpdated?.(unlocked)
    } catch (err) {
      console.error(err)
      setFeedbackMessage('Failed to update mastery')
    } finally {
      setUpdatingMastery(false)
    }
  }

  const handleDiagnosticSubmit = async () => {
    if (quizSelectedOption === null) return
    setQuizSubmitted(true)
    // Option 1 is the correct answer in our curated diagnostic check
    const passed = quizSelectedOption === 1
    setQuizPassed(passed)
    if (passed) {
      await handleTestMastery(true)
    }
  }

  const handleStartLearning = () => {
    onClose()
    void navigate('/learn/demo-roadmap-1/item/item-3')
  }

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
      onClose()
    }
  }

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    if (mins < 60) return `${String(mins)}m`
    const hrs = Math.floor(mins / 60)
    const remMins = mins % 60
    return `${String(hrs)}h ${String(remMins)}m`
  }

  const formatViews = (count: number) => {
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
    if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`
    return count.toLocaleString()
  }

  const masteryPct = Math.round(skill.mastery * 100)

  const getStatusConfig = () => {
    switch (skill.status) {
      case 'MASTERED':
        return {
          icon: CheckCircle2,
          label: `Mastered (${String(masteryPct)}%)`,
          bg: 'rgb(var(--bg-success-subtle))',
          text: 'rgb(var(--text-success))',
          border: 'rgb(var(--border-success))',
        }
      case 'PROFICIENT':
        return {
          icon: Award,
          label: `Proficient (${String(masteryPct)}%)`,
          bg: 'rgb(var(--bg-brand-subtle))',
          text: 'rgb(var(--text-brand))',
          border: 'rgb(var(--border-subtle))',
        }
      case 'LEARNING':
      case 'DEVELOPING':
        return {
          icon: Flame,
          label: `In Progress (${String(masteryPct)}%)`,
          bg: 'rgb(var(--bg-warning-subtle))',
          text: 'rgb(var(--text-warning))',
          border: 'rgb(var(--border-warning))',
        }
      case 'AVAILABLE':
        return {
          icon: Sparkles,
          label: 'Unlocked & Ready',
          bg: 'rgb(var(--bg-brand-subtle))',
          text: 'rgb(var(--text-brand))',
          border: 'rgb(var(--border-subtle))',
        }
      case 'LOCKED':
      default:
        return {
          icon: Lock,
          label: 'Locked',
          bg: 'rgb(var(--bg-sunken))',
          text: 'rgb(var(--text-tertiary))',
          border: 'rgb(var(--border-subtle))',
        }
    }
  }

  const statusConfig = getStatusConfig()
  const StatusIcon = statusConfig.icon

  // Diagnostic questions tailored to the skill
  const diagnosticQuestion = {
    prompt: `What is the core principle and purpose of "${skill.name}"?`,
    options: [
      `It is an optional syntactic wrapper with no architectural or runtime impact.`,
      `It establishes essential invariant structures and operations required for robust system execution.`,
      `It is deprecated in modern industry systems in favor of raw assembly calls.`,
      `It only applies when running on 32-bit legacy hardware.`,
    ],
    correctIndex: 1,
  }

  // Mastery bar color
  const getMasteryColor = () => {
    if (masteryPct >= 80) return 'rgb(var(--text-success))'
    if (masteryPct >= 50) return 'rgb(var(--bg-brand-primary))'
    if (masteryPct > 0) return 'rgb(var(--text-warning))'
    return 'rgb(var(--border-strong))'
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'rgb(var(--bg-overlay) / 0.55)' }}
      onClick={handleOverlayClick}
    >
      <div
        ref={panelRef}
        className="w-full max-w-xl h-full overflow-y-auto flex flex-col shadow-2xl"
        style={{
          backgroundColor: 'rgb(var(--bg-surface))',
          borderLeft: '1px solid rgb(var(--border-default))',
          animation: 'slideInRight 0.25s ease-out',
        }}
      >
        {/* Inline animation keyframes */}
        <style>{`
          @keyframes slideInRight {
            from { transform: translateX(100%); opacity: 0.5; }
            to { transform: translateX(0); opacity: 1; }
          }
        `}</style>

        {/* Header */}
        <div
          className="p-6 sticky top-0 z-10 flex items-start justify-between"
          style={{
            backgroundColor: 'rgb(var(--bg-surface))',
            borderBottom: '1px solid rgb(var(--border-subtle))',
          }}
        >
          <div className="space-y-2 pr-4 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-secondary))',
                  border: '1px solid rgb(var(--border-subtle))',
                }}
              >
                {skill.domain} • {skill.subject}
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  backgroundColor: statusConfig.bg,
                  color: statusConfig.text,
                  border: `1px solid ${statusConfig.border}`,
                }}
              >
                <StatusIcon className="w-3 h-3" />
                {statusConfig.label}
              </span>
            </div>
            <h2
              className="text-xl font-bold tracking-tight leading-snug"
              style={{ color: 'rgb(var(--text-primary))' }}
            >
              {skill.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg transition-colors shrink-0"
            style={{
              color: 'rgb(var(--text-secondary))',
              backgroundColor: 'rgb(var(--bg-sunken))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
            aria-label="Close details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 flex-1">
          {/* Primary Action Button: Start Learning */}
          <div
            className="p-4 rounded-2xl flex items-center justify-between gap-4 shadow-sm"
            style={{
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div className="space-y-1 flex-1 min-w-0">
              <h4 className="text-sm font-bold" style={{ color: 'rgb(var(--text-primary))' }}>
                {skill.status === 'LOCKED'
                  ? 'Prerequisites Incomplete'
                  : skill.status === 'MASTERED'
                    ? 'Concept Mastered'
                    : 'Ready to Study'}
              </h4>
              <p className="text-xs" style={{ color: 'rgb(var(--text-secondary))' }}>
                {skill.status === 'LOCKED'
                  ? `Complete ${String(skill.missingPrerequisites.length)} prerequisite(s) to unlock.`
                  : 'Interactive lesson with curated video, AI tutor & quiz.'}
              </p>
            </div>

            <button
              onClick={handleStartLearning}
              disabled={skill.status === 'LOCKED'}
              className="py-2.5 px-5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md transition-all shrink-0 disabled:opacity-50"
              style={{
                backgroundColor:
                  skill.status === 'LOCKED'
                    ? 'rgb(var(--bg-sunken))'
                    : 'rgb(var(--bg-brand-primary))',
                color:
                  skill.status === 'LOCKED'
                    ? 'rgb(var(--text-tertiary))'
                    : 'rgb(var(--text-on-brand))',
              }}
            >
              {skill.status === 'LOCKED' ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Locked
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {skill.status === 'MASTERED' ? 'Review' : 'Start'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {/* Feedback banner */}
          {feedbackMessage && (
            <div
              className="p-3.5 rounded-xl text-xs font-medium flex items-start gap-2.5"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--text-brand))',
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{feedbackMessage}</span>
            </div>
          )}

          {/* Description */}
          <div>
            <h4
              className="text-[11px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5"
              style={{ color: 'rgb(var(--text-tertiary))' }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              About this skill
            </h4>
            <p className="text-sm leading-relaxed" style={{ color: 'rgb(var(--text-secondary))' }}>
              {skill.description ||
                `Core concept in ${skill.domain}. Mastering this enables deeper capability in ${skill.subject}.`}
            </p>
          </div>

          {/* Metadata Grid */}
          <div
            className="grid grid-cols-3 gap-3 p-4 rounded-xl"
            style={{
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div className="text-center space-y-1">
              <Clock className="w-4 h-4 mx-auto" style={{ color: 'rgb(var(--text-tertiary))' }} />
              <div
                className="text-sm font-bold tabular-nums"
                style={{ color: 'rgb(var(--text-primary))' }}
              >
                {skill.estimatedMinutes}m
              </div>
              <div className="text-[10px]" style={{ color: 'rgb(var(--text-tertiary))' }}>
                Est. Time
              </div>
            </div>
            <div className="text-center space-y-1">
              <Layers className="w-4 h-4 mx-auto" style={{ color: 'rgb(var(--text-tertiary))' }} />
              <div
                className="text-sm font-bold tabular-nums"
                style={{ color: 'rgb(var(--text-primary))' }}
              >
                {skill.difficulty}/5
              </div>
              <div className="text-[10px]" style={{ color: 'rgb(var(--text-tertiary))' }}>
                Complexity
              </div>
            </div>
            <div className="text-center space-y-1">
              <Award className="w-4 h-4 mx-auto" style={{ color: getMasteryColor() }} />
              <div className="text-sm font-bold tabular-nums" style={{ color: getMasteryColor() }}>
                {masteryPct}%
              </div>
              <div className="text-[10px]" style={{ color: 'rgb(var(--text-tertiary))' }}>
                Mastery
              </div>
            </div>
          </div>

          {/* Mastery Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span style={{ color: 'rgb(var(--text-secondary))' }}>Retention & Mastery</span>
              <span style={{ color: getMasteryColor() }}>{masteryPct}%</span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgb(var(--bg-sunken))' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${String(Math.max(3, masteryPct))}%`,
                  backgroundColor: getMasteryColor(),
                }}
              />
            </div>
          </div>

          {/* Interactive Knowledge Diagnostic (Diagnostic Quiz) */}
          <div
            className="p-4 rounded-xl space-y-3"
            style={{
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h5
                  className="text-sm font-semibold flex items-center gap-1.5"
                  style={{ color: 'rgb(var(--text-primary))' }}
                >
                  <HelpCircle className="w-4 h-4" style={{ color: 'rgb(var(--ai-accent))' }} />
                  Knowledge Check
                </h5>
                <p className="text-[11px] mt-0.5" style={{ color: 'rgb(var(--text-secondary))' }}>
                  Test understanding to unlock downstream nodes.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowDiagnostic(!showDiagnostic)
                }}
                className="text-[11px] font-semibold py-1.5 px-3 rounded-lg transition-all"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-brand))',
                  border: '1px solid rgb(var(--border-subtle))',
                }}
              >
                {showDiagnostic ? 'Hide Quiz' : 'Take Quiz'}
              </button>
            </div>

            {showDiagnostic ? (
              <div className="space-y-3 pt-2">
                <p
                  className="text-xs font-medium leading-relaxed"
                  style={{ color: 'rgb(var(--text-primary))' }}
                >
                  {diagnosticQuestion.prompt}
                </p>
                <div className="space-y-2">
                  {diagnosticQuestion.options.map((opt, idx) => {
                    const isSelected = quizSelectedOption === idx
                    const isCorrect = quizSubmitted && idx === diagnosticQuestion.correctIndex
                    const isWrong =
                      quizSubmitted && isSelected && idx !== diagnosticQuestion.correctIndex

                    return (
                      <button
                        key={idx}
                        disabled={quizSubmitted}
                        onClick={() => {
                          setQuizSelectedOption(idx)
                        }}
                        className="w-full text-left p-3 rounded-lg text-xs transition-all flex items-start gap-2.5 leading-relaxed"
                        style={{
                          backgroundColor: isCorrect
                            ? 'rgb(var(--bg-success-subtle))'
                            : isWrong
                              ? 'rgb(var(--bg-danger-subtle))'
                              : isSelected
                                ? 'rgb(var(--bg-brand-subtle))'
                                : 'rgb(var(--bg-sunken))',
                          border: isCorrect
                            ? '1.5px solid rgb(var(--border-success))'
                            : isWrong
                              ? '1.5px solid rgb(var(--border-danger))'
                              : isSelected
                                ? '1.5px solid rgb(var(--ring-focus))'
                                : '1px solid rgb(var(--border-subtle))',
                          color: 'rgb(var(--text-primary))',
                          opacity: quizSubmitted && !isSelected && !isCorrect ? 0.5 : 1,
                        }}
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5"
                          style={{
                            backgroundColor: isCorrect
                              ? 'rgb(var(--text-success))'
                              : isWrong
                                ? 'rgb(var(--text-danger))'
                                : isSelected
                                  ? 'rgb(var(--bg-brand-primary))'
                                  : 'rgb(var(--border-default))',
                            color:
                              isSelected || isCorrect || isWrong
                                ? 'rgb(var(--text-inverse))'
                                : 'rgb(var(--text-secondary))',
                          }}
                        >
                          {isCorrect ? '✓' : isWrong ? '✗' : String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>

                {!quizSubmitted ? (
                  <button
                    disabled={quizSelectedOption === null || updatingMastery}
                    onClick={() => {
                      void handleDiagnosticSubmit()
                    }}
                    className="w-full py-2.5 px-3 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: 'rgb(var(--bg-brand-primary))',
                      color: 'rgb(var(--text-on-brand))',
                      opacity: quizSelectedOption === null ? 0.5 : 1,
                    }}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Submit Answer
                  </button>
                ) : (
                  <div
                    className="p-3 rounded-lg text-xs font-medium flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: quizPassed
                        ? 'rgb(var(--bg-success-subtle))'
                        : 'rgb(var(--bg-warning-subtle))',
                      color: quizPassed ? 'rgb(var(--text-success))' : 'rgb(var(--text-warning))',
                      border: `1px solid ${
                        quizPassed ? 'rgb(var(--border-success))' : 'rgb(var(--border-warning))'
                      }`,
                    }}
                  >
                    <span>
                      {quizPassed
                        ? '✓ Correct! Downstream nodes updated.'
                        : 'Incorrect — we recommend starting the lesson.'}
                    </span>
                    <button
                      onClick={() => {
                        setQuizSubmitted(false)
                        setQuizSelectedOption(null)
                      }}
                      className="font-bold text-[11px] px-2 py-0.5 rounded-md whitespace-nowrap"
                      style={{
                        backgroundColor: quizPassed
                          ? 'rgb(var(--text-success))'
                          : 'rgb(var(--text-warning))',
                        color: 'rgb(var(--text-inverse))',
                      }}
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex gap-2 pt-1">
                <button
                  disabled={updatingMastery}
                  onClick={() => {
                    void handleTestMastery(true)
                  }}
                  className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all shadow-sm flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'rgb(var(--bg-brand-primary))',
                    color: 'rgb(var(--text-on-brand))',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark as Mastered
                </button>
                <button
                  disabled={updatingMastery}
                  onClick={() => {
                    void handleTestMastery(false)
                  }}
                  className="py-2 px-3 rounded-lg text-xs font-medium transition-all"
                  style={{
                    backgroundColor: 'rgb(var(--bg-sunken))',
                    color: 'rgb(var(--text-secondary))',
                    border: '1px solid rgb(var(--border-subtle))',
                  }}
                >
                  Needs Review
                </button>
              </div>
            )}
          </div>

          {/* Prerequisites Section */}
          <div className="space-y-2.5">
            <h4
              className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
              style={{ color: 'rgb(var(--text-tertiary))' }}
            >
              <Lock className="w-3.5 h-3.5" />
              Prerequisites ({skill.prerequisites.length})
            </h4>
            {skill.prerequisites.length === 0 ? (
              <p
                className="text-xs italic px-3 py-2 rounded-lg"
                style={{
                  color: 'rgb(var(--text-secondary))',
                  backgroundColor: 'rgb(var(--bg-sunken))',
                }}
              >
                No prerequisites — this is a foundational root skill.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {skill.prerequisites.map((prereq) => {
                  const isMissing = skill.missingPrerequisites.includes(prereq)
                  return (
                    <button
                      key={prereq}
                      onClick={() => onSelectSkill?.(prereq)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                      style={{
                        backgroundColor: isMissing
                          ? 'rgb(var(--bg-danger-subtle))'
                          : 'rgb(var(--bg-success-subtle))',
                        color: isMissing ? 'rgb(var(--text-danger))' : 'rgb(var(--text-success))',
                        border: isMissing
                          ? '1px solid rgb(var(--border-danger))'
                          : '1px solid rgb(var(--border-success))',
                      }}
                    >
                      {isMissing ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      <span>{prereq}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Downstream Unlocked Skills */}
          {skill.dependents.length > 0 && (
            <div className="space-y-2.5">
              <h4
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'rgb(var(--text-tertiary))' }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'rgb(var(--ai-accent))' }} />
                Unlocks ({skill.dependents.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {skill.dependents.map((dep) => (
                  <button
                    key={dep}
                    onClick={() => onSelectSkill?.(dep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    style={{
                      backgroundColor: 'rgb(var(--bg-sunken))',
                      color: 'rgb(var(--text-secondary))',
                      border: '1px solid rgb(var(--border-subtle))',
                    }}
                  >
                    <ChevronRight className="w-3 h-3" style={{ color: 'rgb(var(--ai-accent))' }} />
                    <span>{dep}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Curated YouTube Video Resources */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'rgb(var(--text-tertiary))' }}
              >
                <Video className="w-3.5 h-3.5" />
                Video Resources ({resources.length})
              </h4>
              {resources.length > 0 && (
                <span
                  className="text-[10px] font-medium"
                  style={{ color: 'rgb(var(--text-tertiary))' }}
                >
                  Matched to this skill
                </span>
              )}
            </div>

            {loadingResources ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-xl animate-pulse"
                    style={{ backgroundColor: 'rgb(var(--bg-sunken))' }}
                  />
                ))}
              </div>
            ) : resources.length === 0 ? (
              <div
                className="p-4 rounded-xl text-center text-xs flex flex-col items-center gap-2"
                style={{
                  backgroundColor: 'rgb(var(--bg-sunken))',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                <Video className="w-5 h-5" style={{ color: 'rgb(var(--text-tertiary))' }} />
                No mapped resources yet. Click "Start Learning" to query YouTube.
              </div>
            ) : (
              <div className="space-y-2.5">
                {resources.map((res) => (
                  <a
                    key={res.id}
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl flex gap-3 group transition-all"
                    style={{
                      backgroundColor: 'rgb(var(--bg-elevated))',
                      border: '1px solid rgb(var(--border-subtle))',
                    }}
                  >
                    {res.thumbnailUrl && (
                      <div
                        className="relative shrink-0 rounded-lg overflow-hidden"
                        style={{ width: 112, height: 68, backgroundColor: 'rgb(var(--bg-sunken))' }}
                      >
                        <img
                          src={res.thumbnailUrl}
                          alt={res.title}
                          className="w-full h-full object-cover transition-transform duration-300"
                          loading="lazy"
                        />
                        <div
                          className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                          style={{
                            backgroundColor: 'rgb(var(--bg-overlay) / 0.75)',
                            color: 'rgb(var(--text-inverse))',
                          }}
                        >
                          {formatDuration(res.durationSeconds)}
                        </div>
                      </div>
                    )}
                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                      <div>
                        <h5
                          className="text-xs font-semibold leading-snug line-clamp-2"
                          style={{ color: 'rgb(var(--text-primary))' }}
                        >
                          {res.title}
                        </h5>
                        <p
                          className="text-[11px] mt-1"
                          style={{ color: 'rgb(var(--text-tertiary))' }}
                        >
                          {res.channelName} • {formatViews(res.viewCount)} views
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                          style={{
                            backgroundColor: 'rgb(var(--bg-brand-subtle))',
                            color: 'rgb(var(--text-brand))',
                          }}
                        >
                          Match: {Math.round(res.coverageScore * 100)}%
                        </span>
                        <ExternalLink
                          className="w-3 h-3 ml-auto"
                          style={{ color: 'rgb(var(--text-tertiary))' }}
                        />
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
