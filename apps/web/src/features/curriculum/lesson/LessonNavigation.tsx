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
  previousLesson = {
    id: 'item-1',
    title: 'HTTP/1.1 Model & Head-of-Line Blocking',
  },
  nextLesson = {
    id: 'item-2',
    title: 'HTTP Caching, CDNs & ETag Validation',
  },
}: LessonNavigationProps) {
  return (
    <nav
      aria-label="Lesson Sequence Navigation"
      className="pt-8 pb-12 border-t flex flex-col sm:flex-row items-center justify-between gap-4"
      style={{ borderColor: 'rgb(var(--border-subtle))' }}
    >
      {/* Previous Lesson */}
      {previousLesson ? (
        <Link
          to={`/learn/${roadmapId}/item/${previousLesson.id}`}
          className="p-3.5 rounded-2xl border transition-all hover:scale-[1.01] flex items-center gap-3 w-full sm:w-auto min-w-[240px] group"
          style={{
            backgroundColor: 'rgb(var(--bg-surface))',
            borderColor: 'rgb(var(--border-subtle))',
          }}
        >
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'rgb(var(--bg-sunken))',
              borderColor: 'rgb(var(--border-subtle))',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          </div>
          <div className="space-y-0.5 text-left truncate">
            <span
              className="text-[10px] uppercase font-bold tracking-wider block"
              style={{ color: 'rgb(var(--text-tertiary))' }}
            >
              Previous Lesson
            </span>
            <span
              className="text-xs font-semibold truncate block group-hover:text-brand"
              style={{ color: 'rgb(var(--text-primary))' }}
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
          className="p-3.5 rounded-2xl border transition-all hover:scale-[1.01] flex items-center justify-between gap-3 w-full sm:w-auto min-w-[240px] group text-right"
          style={{
            backgroundColor: 'rgb(var(--bg-surface))',
            borderColor: 'rgb(var(--border-subtle))',
          }}
        >
          <div className="space-y-0.5 text-right truncate">
            <span
              className="text-[10px] uppercase font-bold tracking-wider block"
              style={{ color: 'rgb(var(--text-tertiary))' }}
            >
              Next Lesson
            </span>
            <span
              className="text-xs font-semibold truncate block group-hover:text-brand"
              style={{ color: 'rgb(var(--text-primary))' }}
            >
              {nextLesson.title}
            </span>
          </div>
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              borderColor: 'rgb(var(--border-brand))',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </div>
        </Link>
      ) : (
        <div />
      )}
    </nav>
  )
}
