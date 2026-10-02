import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface LessonNavigationProps {
  roadmapId?: string
  previousLesson?: {
    id: string
    title: string
  } | null
  nextLesson?: {
    id: string
    title: string
  } | null
}

export function LessonNavigation({
  roadmapId = 'demo-roadmap-1',
  previousLesson = null,
  nextLesson = null,
}: LessonNavigationProps) {
  return (
    <nav aria-label="Lesson Sequence Navigation" className="lesson-nav-bar">
      {/* Previous Lesson */}
      {previousLesson ? (
        <Link to={`/learn/${roadmapId}/item/${previousLesson.id}`} className="lesson-nav-card">
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              backgroundColor: 'rgb(var(--bg-sunken))',
              border: '1px solid rgb(var(--border-subtle))',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            <ArrowLeft className="w-4 h-4" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
            <span
              style={{
                fontSize: '0.675rem',
                textTransform: 'uppercase',
                fontWeight: 800,
                letterSpacing: '0.05em',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Previous Lesson
            </span>
            <span
              style={{
                fontSize: '0.85rem',
                fontWeight: 700,
                color: 'rgb(var(--text-primary))',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {previousLesson.title}
            </span>
          </div>
        </Link>
      ) : (
        <div />
      )}

      {/* Next Lesson */}
      {nextLesson ? (
        <Link
          to={`/learn/${roadmapId}/item/${nextLesson.id}`}
          className="lesson-nav-card"
          style={{ justifyContent: 'flex-end', textAlign: 'right' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden' }}>
            <span
              style={{
                fontSize: '0.675rem',
                textTransform: 'uppercase',
                fontWeight: 800,
                letterSpacing: '0.05em',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Next Lesson
            </span>
            <span
              style={{
                fontSize: '0.85rem',
                fontWeight: 700,
                color: 'rgb(var(--text-primary))',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {nextLesson.title}
            </span>
          </div>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              border: '1px solid rgb(var(--border-brand))',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <ArrowRight className="w-4 h-4" />
          </div>
        </Link>
      ) : (
        <div />
      )}
    </nav>
  )
}
