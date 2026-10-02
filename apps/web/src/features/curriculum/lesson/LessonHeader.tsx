import { Button } from '@lumora/ui'
import { ArrowLeft, Bookmark, Check, CheckCircle2, ChevronRight, Share2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

export interface LessonHeaderProps {
  roadmapId?: string
  roadmapTitle?: string
  moduleTitle?: string
  lessonTitle: string
  durationText?: string
  instructor?: string
  lessonNumber?: number
  totalLessons?: number
  isCompleted: boolean
  isBookmarked: boolean
  onToggleComplete: () => void
  onToggleBookmark: () => void
}

export function LessonHeader({
  roadmapId = 'demo-roadmap-1',
  roadmapTitle = 'Backend Engineering',
  moduleTitle = 'Web Protocols',
  lessonTitle,
  durationText = '10m 42s',
  instructor = 'ByteByteGo',
  lessonNumber = 4,
  totalLessons = 12,
  isCompleted,
  isBookmarked,
  onToggleComplete,
  onToggleBookmark,
}: LessonHeaderProps) {
  const [copied, setCopied] = useState(false)
  const progressPercent = Math.round((lessonNumber / totalLessons) * 100)

  const handleShare = () => {
    void navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
    }, 1800)
  }

  return (
    <header className="lesson-header">
      {/* Row 1: Back Navigation */}
      <div>
        <Link to={`/learn/${roadmapId}`} className="lesson-header__back">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Roadmap</span>
        </Link>
      </div>

      {/* Main Header Content Grid */}
      <div className="lesson-header__main">
        {/* Left Column: Breadcrumb + Title + Metadata */}
        <div className="lesson-header__titles">
          {/* Breadcrumb */}
          <nav className="lesson-header__breadcrumb">
            <span>{roadmapTitle}</span>
            <ChevronRight className="w-3.5 h-3.5" style={{ color: 'rgb(var(--text-tertiary))' }} />
            <span className="lesson-header__breadcrumb-target">{moduleTitle}</span>
          </nav>

          {/* Large Dominant Lesson Title */}
          <h1 className="lesson-header__title">{lessonTitle}</h1>

          {/* Metadata Row */}
          <div className="lesson-header__meta">
            <span>{durationText}</span>
            <span>•</span>
            <span style={{ color: 'rgb(var(--text-primary))' }}>{instructor}</span>
            <span>•</span>
            <span className="lesson-header__meta-chip">Interactive Video Lesson</span>
          </div>
        </div>

        {/* Right Column: Progress Card & Action Bar */}
        <div className="lesson-header__actions">
          {/* Progress Widget */}
          <div className="lesson-header__progress-card">
            <div className="lesson-header__progress-text">
              <span style={{ color: 'rgb(var(--text-secondary))' }}>
                Lesson {lessonNumber} of {totalLessons}
              </span>
              <span style={{ color: 'rgb(var(--text-brand))' }}>{progressPercent}%</span>
            </div>
            {/* Progress Track */}
            <div className="lesson-header__progress-track">
              <div
                className="lesson-header__progress-bar"
                style={{ width: `${String(progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="lesson-header__button-group">
            <Button
              variant={isCompleted ? 'primary' : 'secondary'}
              size="sm"
              onClick={onToggleComplete}
              style={{
                borderRadius: '12px',
                padding: '8px 16px',
                fontSize: '0.825rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                ...(isCompleted
                  ? {
                      backgroundColor: 'rgb(var(--bg-success-subtle))',
                      borderColor: 'rgb(var(--border-success))',
                      color: 'rgb(var(--text-success))',
                    }
                  : {}),
              }}
            >
              <CheckCircle2
                className={`w-4 h-4 ${isCompleted ? 'fill-current' : ''}`}
                style={{ color: isCompleted ? 'rgb(var(--text-success))' : 'inherit' }}
              />
              <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleBookmark}
              style={{
                borderRadius: '12px',
                padding: '8px 12px',
                border: '1px solid rgb(var(--border-subtle))',
                backgroundColor: isBookmarked
                  ? 'rgb(var(--bg-warning-subtle))'
                  : 'rgb(var(--bg-surface))',
                borderColor: isBookmarked
                  ? 'rgb(var(--border-warning))'
                  : 'rgb(var(--border-subtle))',
                color: isBookmarked ? 'rgb(var(--text-warning))' : 'rgb(var(--text-secondary))',
              }}
              title={isBookmarked ? 'Bookmarked' : 'Bookmark lesson'}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleShare}
              style={{
                borderRadius: '12px',
                padding: '8px 12px',
                border: '1px solid rgb(var(--border-subtle))',
                backgroundColor: 'rgb(var(--bg-surface))',
                color: 'rgb(var(--text-secondary))',
              }}
              title="Share Lesson URL"
            >
              {copied ? (
                <Check className="w-4 h-4" style={{ color: 'rgb(var(--text-success))' }} />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </header>
  )
}
