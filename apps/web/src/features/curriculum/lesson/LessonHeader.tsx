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
    <header className="space-y-4 pt-2 pb-6">
      {/* Row 1: Back Navigation */}
      <div>
        <Link
          to={`/learn/${roadmapId}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors group"
          style={{ color: 'rgb(var(--text-secondary))' }}
        >
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span className="group-hover:text-primary">Back to Roadmap</span>
        </Link>
      </div>

      {/* Main Header Content Grid */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        {/* Left Column: Breadcrumb + Title + Metadata */}
        <div className="space-y-2 max-w-3xl">
          {/* Breadcrumb */}
          <nav
            className="flex items-center text-xs font-medium space-x-1.5"
            style={{ color: 'rgb(var(--text-secondary))' }}
          >
            <span>{roadmapTitle}</span>
            <ChevronRight className="w-3 h-3" style={{ color: 'rgb(var(--text-tertiary))' }} />
            <span style={{ color: 'rgb(var(--text-brand))' }}>{moduleTitle}</span>
          </nav>

          {/* Large Dominant Lesson Title */}
          <h1
            className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight"
            style={{ color: 'rgb(var(--text-primary))' }}
          >
            {lessonTitle}
          </h1>

          {/* Metadata Row */}
          <div
            className="flex items-center gap-2.5 text-xs font-medium flex-wrap pt-0.5"
            style={{ color: 'rgb(var(--text-secondary))' }}
          >
            <span>{durationText}</span>
            <span>•</span>
            <span style={{ color: 'rgb(var(--text-primary))' }}>{instructor}</span>
            <span>•</span>
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
              style={{
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--text-brand))',
              }}
            >
              Interactive Video Lesson
            </span>
          </div>
        </div>

        {/* Right Column: Progress Card & Action Bar */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3.5 shrink-0">
          {/* Progress Widget */}
          <div
            className="px-4 py-2.5 rounded-2xl border flex flex-col gap-1.5 w-full sm:w-auto min-w-[210px]"
            style={{
              backgroundColor: 'rgb(var(--bg-surface))',
              borderColor: 'rgb(var(--border-subtle))',
            }}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span style={{ color: 'rgb(var(--text-secondary))' }}>
                Lesson {lessonNumber} of {totalLessons}
              </span>
              <span style={{ color: 'rgb(var(--text-brand))' }}>{progressPercent}%</span>
            </div>
            {/* Progress Track */}
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgb(var(--bg-sunken))' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${String(progressPercent)}%`,
                  backgroundColor: 'rgb(var(--bg-brand-primary))',
                }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              variant={isCompleted ? 'primary' : 'secondary'}
              size="sm"
              onClick={onToggleComplete}
              className="rounded-xl text-xs font-semibold px-3.5 py-2 flex items-center gap-1.5 shadow-sm transition-all"
              style={
                isCompleted
                  ? {
                      backgroundColor: 'rgb(var(--bg-success-subtle))',
                      borderColor: 'rgb(var(--border-success))',
                      color: 'rgb(var(--text-success))',
                    }
                  : undefined
              }
            >
              <CheckCircle2
                className={`w-4 h-4 ${isCompleted ? 'fill-current' : 'text-secondary'}`}
              />
              <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleBookmark}
              className="rounded-xl px-2.5 py-2 border transition-all"
              style={{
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
              className="rounded-xl px-2.5 py-2 border transition-all"
              style={{
                backgroundColor: 'rgb(var(--bg-surface))',
                borderColor: 'rgb(var(--border-subtle))',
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
