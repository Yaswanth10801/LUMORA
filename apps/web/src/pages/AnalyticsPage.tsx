import { Badge, Button, Icon, ProgressRing, Skeleton } from '@lumora/ui'
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  GraduationCap,
  Layers,
  Loader2,
  RefreshCw,
  Target,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  RetentionVelocityCard,
  StudyHeatmap,
  WeakTopicsCard,
  WeeklyReportCard,
} from '../features/analytics'
import {
  analyticsService,
  type CourseProgressItem,
  type DashboardData,
  type HeatmapDay,
  type RetentionPoint,
  type SkillMasteryItem,
} from '../services/analytics.service'
import { roadmapService } from '../services/roadmap.service'

import type { ApiRoadmap } from '../features/curriculum/roadmap/roadmapAdapter'

export function AnalyticsPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [heatmapDays, setHeatmapDays] = useState<HeatmapDay[]>([])
  const [retentionPoints, setRetentionPoints] = useState<RetentionPoint[]>([])
  const [masteries, setMasteries] = useState<SkillMasteryItem[]>([])
  const [activeRoadmap, setActiveRoadmap] = useState<ApiRoadmap | null>(null)
  const [activeCourseId, setActiveCourseId] = useState<string>(() => {
    return roadmapService.getActiveRoadmapId() ?? ''
  })
  const [allCourses, setAllCourses] = useState<CourseProgressItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const [skillFilter, setSkillFilter] = useState<'ALL' | 'MASTERED' | 'LEARNING'>('ALL')
  const [courseFilter, setCourseFilter] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED'>('ALL')

  // Course deletion state with accessible focus management
  const [courseToDelete, setCourseToDelete] = useState<CourseProgressItem | null>(null)
  const [isDeletingCourse, setIsDeletingCourse] = useState(false)
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null)
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null)
  const lastActiveElementRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!courseToDelete) {
      if (lastActiveElementRef.current) {
        lastActiveElementRef.current.focus()
        lastActiveElementRef.current = null
      }
      return
    }

    lastActiveElementRef.current = document.activeElement as HTMLElement | null
    const timer = setTimeout(() => {
      cancelButtonRef.current?.focus()
    }, 50)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeletingCourse) {
        setCourseToDelete(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [courseToDelete, isDeletingCourse])

  const loadAnalytics = useCallback(async (overrideId?: string, manual = false) => {
    if (manual) setIsRefreshing(true)
    try {
      const userRoadmaps = await roadmapService.listUserRoadmaps().catch(() => [])
      const preferredId = overrideId ?? roadmapService.getActiveRoadmapId()
      const matchedPreferred =
        preferredId && userRoadmaps.some((r) => r.id === preferredId) ? preferredId : undefined
      const activeRoadmapId = matchedPreferred ?? userRoadmaps[0]?.id

      const [dash, heatmap, retention, skillList, rm] = await Promise.all([
        analyticsService.getDashboard(activeRoadmapId),
        analyticsService.getHeatmap(365).catch(() => []),
        analyticsService.getRetentionCurve().catch(() => []),
        analyticsService.getMasteries().catch(() => []),
        activeRoadmapId
          ? roadmapService.getRoadmap(activeRoadmapId).catch(() => null)
          : Promise.resolve(null),
      ])

      setData(dash)
      setLoadError(null)
      setLastSyncedAt(new Date())
      if (dash.courses) {
        setAllCourses(dash.courses)
      }

      // Fallback course mapping from listUserRoadmaps if dash.courses not populated
      if ((!dash.courses || dash.courses.length === 0) && userRoadmaps.length > 0) {
        const mapped = userRoadmaps.map((r) => {
          const rItems = r.modules.flatMap((m) => m.items ?? [])
          const rCompleted = rItems.filter((i) => i.isCompleted).length
          const rTotal = rItems.length
          const rPercent = rTotal > 0 ? Math.round((rCompleted / rTotal) * 100) : 0
          const isDone = rPercent === 100 || r.status === 'COMPLETED'
          return {
            id: r.id,
            title: r.title,
            domain: r.domain ?? 'Engineering',
            status: isDone ? ('COMPLETED' as const) : ('IN_PROGRESS' as const),
            progressPercent: rPercent,
            completedItems: rCompleted,
            totalItems: rTotal,
            modulesCount: r.modules.length,
            totalHours: r.totalHours ?? 0,
            updatedAt: new Date().toISOString(),
          }
        })
        setAllCourses(mapped)
      } else if (!dash.courses && userRoadmaps.length === 0) {
        setAllCourses([])
      }

      setHeatmapDays(heatmap)
      setRetentionPoints(retention)
      setMasteries(skillList)
      if (rm) {
        setActiveRoadmap(rm)
        setActiveCourseId(rm.id)
      } else if (activeRoadmapId) {
        setActiveCourseId(activeRoadmapId)
      } else {
        setActiveRoadmap(null)
        setActiveCourseId('')
      }
    } catch (err) {
      console.warn('Analytics loading error:', err)
      setLoadError('Unable to load live analytics right now. Please refresh or sign in again.')
    } finally {
      setIsLoading(false)
      if (manual) setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void loadAnalytics()

    const handleLiveRefresh = () => {
      void loadAnalytics()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadAnalytics()
      }
    }
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadAnalytics()
      }
    }, 30_000)

    window.addEventListener('lumora:roadmap-deleted', handleLiveRefresh)
    window.addEventListener('lumora:active-roadmap-changed', handleLiveRefresh)
    window.addEventListener('lumora:analytics-updated', handleLiveRefresh)
    window.addEventListener('focus', handleLiveRefresh)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearInterval(pollInterval)
      window.removeEventListener('lumora:roadmap-deleted', handleLiveRefresh)
      window.removeEventListener('lumora:active-roadmap-changed', handleLiveRefresh)
      window.removeEventListener('lumora:analytics-updated', handleLiveRefresh)
      window.removeEventListener('focus', handleLiveRefresh)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [loadAnalytics])

  const handleConfirmDeleteCourse = async () => {
    if (!courseToDelete) return
    setIsDeletingCourse(true)
    try {
      await roadmapService.deleteRoadmap(courseToDelete.id)

      // Immediately filter out the course locally
      setAllCourses((prev) => prev.filter((c) => c.id !== courseToDelete.id))

      // If this course was the active track, switch to another or clear
      if (activeRoadmap?.id === courseToDelete.id) {
        const remaining = allCourses.filter((c) => c.id !== courseToDelete.id)
        const firstRemaining = remaining[0]
        if (firstRemaining) {
          roadmapService.setActiveRoadmapId(firstRemaining.id)
        }
      }

      // Reload all analytics so metrics, masteries, and velocity reflect database removal
      await loadAnalytics()

      setDeleteMessage(
        `Course "${courseToDelete.title}" and its progress have been permanently removed.`,
      )
      setTimeout(() => {
        setDeleteMessage(null)
      }, 6000)
      setCourseToDelete(null)
    } catch (err) {
      console.error('Failed to delete course:', err)
    } finally {
      setIsDeletingCourse(false)
    }
  }

  // Calculate real course progress from actual roadmap items
  const allItems = (activeRoadmap?.modules ?? []).flatMap((m) => m.items ?? [])
  const completedItemsCount = allItems.filter((i) => i.isCompleted).length
  const totalItemsCount = allItems.length
  const computedProgressPercent =
    totalItemsCount > 0
      ? Math.round((completedItemsCount / totalItemsCount) * 100)
      : (data?.progress.roadmapCompletion ?? 0)

  // Real skills counts
  const realMasteredCount = masteries.filter(
    (m) => m.level === 'MASTERED' || m.level === 'PROFICIENT',
  ).length
  const totalSkillsCount = Math.max(
    masteries.length,
    data?.progress.totalSkills ?? 0,
    totalItemsCount,
    1,
  )

  // Filter skills list
  const filteredMasteries = masteries.filter((m) => {
    if (skillFilter === 'MASTERED') return m.level === 'MASTERED' || m.level === 'PROFICIENT'
    if (skillFilter === 'LEARNING') return m.level !== 'MASTERED' && m.level !== 'PROFICIENT'
    return true
  })

  // Filter courses list
  const filteredCourses = allCourses.filter((c) => {
    if (courseFilter === 'COMPLETED') return c.status === 'COMPLETED'
    if (courseFilter === 'IN_PROGRESS') return c.status === 'IN_PROGRESS'
    return true
  })

  const completedCoursesCount = allCourses.filter((c) => c.status === 'COMPLETED').length
  const inProgressCoursesCount = allCourses.filter((c) => c.status === 'IN_PROGRESS').length

  // Switch active course handler
  const handleSetActiveCourse = async (courseId: string) => {
    setActiveCourseId(courseId)
    roadmapService.setActiveRoadmapId(courseId)
    try {
      const rm = await roadmapService.getRoadmap(courseId)
      setActiveRoadmap(rm)
    } catch (e) {
      console.warn('Failed to fetch full roadmap for active track:', e)
    }
    void loadAnalytics(courseId)
  }

  // Format projected finish date
  const formattedFinishDate = data?.progress.projectedFinishDate
    ? new Date(data.progress.projectedFinishDate).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null

  const getLevelBadgeVariant = (level: string): 'brand' | 'success' | 'warning' | 'neutral' => {
    switch (level) {
      case 'MASTERED':
        return 'success'
      case 'PROFICIENT':
        return 'brand'
      case 'FAMILIAR':
        return 'neutral'
      default:
        return 'warning'
    }
  }

  return (
    <div
      aria-busy={isLoading}
      style={{
        maxWidth: '1280px',
        margin: '0 auto',
        padding: '32px 24px 64px',
        display: 'flex',
        flexDirection: 'column',
        gap: '32px',
      }}
    >
      {/* Header Bar */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '20px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Badge variant="brand" pill>
              <Icon icon={BarChart3} size="sm" /> Analytics &amp; Mastery Engine
            </Badge>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
                color: loadError ? 'rgb(var(--text-warning))' : 'rgb(var(--text-tertiary))',
              }}
            >
              {loadError
                ? 'Live API Offline'
                : lastSyncedAt
                  ? `Live · Synced ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                  : 'Real Database Metrics'}
            </span>
          </div>

          <h1
            style={{
              margin: 0,
              fontSize: '2rem',
              lineHeight: '2.5rem',
              fontWeight: 600,
              color: 'rgb(var(--text-primary))',
              letterSpacing: '-0.02em',
            }}
          >
            Learning Analytics &amp; Course Progress
          </h1>
          <p
            style={{
              margin: '6px 0 0',
              fontSize: '0.9375rem',
              lineHeight: '1.5rem',
              color: 'rgb(var(--text-secondary))',
            }}
          >
            Verified course completion breakdown, in-progress tracks, skill mastery evaluation, and
            activity calendar.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="sm"
            disabled={isRefreshing}
            onClick={() => {
              void loadAnalytics(undefined, true)
            }}
          >
            <Icon icon={RefreshCw} size="sm" />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
          </Button>

          {activeRoadmap && (
            <Link to={`/learn/${activeRoadmap.id}`} style={{ textDecoration: 'none' }}>
              <Button variant="secondary" size="sm">
                <Icon icon={BookOpen} size="sm" />
                <span>Active Course</span>
              </Button>
            </Link>
          )}

          <Link to="/skills" style={{ textDecoration: 'none' }}>
            <Button variant="ghost" size="sm">
              <Icon icon={Compass} size="sm" />
              <span>Skill Graph</span>
            </Button>
          </Link>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            padding: '12px 16px',
            borderRadius: '12px',
            backgroundColor: 'rgb(var(--bg-warning-subtle))',
            border: '1px solid rgb(var(--border-warning-subtle))',
            color: 'rgb(var(--text-warning))',
            fontSize: '0.8125rem',
            fontWeight: 500,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle style={{ width: 16, height: 16, flexShrink: 0 }} />
            {loadError}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadAnalytics(undefined, true)
            }}
          >
            Retry
          </Button>
        </div>
      )}

      {/* 4-Stat Real Metrics Banner */}
      <section
        aria-label="Core progress metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
        }}
      >
        {/* Metric 1: Roadmap Completion */}
        <div
          style={{
            padding: '20px',
            borderRadius: '18px',
            border: '1px solid rgb(var(--border-subtle))',
            backgroundColor: 'rgb(var(--bg-surface))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Active Course Progress
            </span>
            <div
              style={{
                marginTop: '4px',
                fontSize: '1.5rem',
                lineHeight: '2rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-primary))',
              }}
            >
              {isLoading ? (
                <Skeleton
                  shape="rect"
                  style={{ width: '64px', height: '28px', borderRadius: '6px' }}
                />
              ) : (
                `${String(computedProgressPercent)}%`
              )}
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              {totalItemsCount > 0
                ? `${String(completedItemsCount)} / ${String(totalItemsCount)} items completed`
                : (activeRoadmap?.title ?? 'Active roadmap')}
            </span>
          </div>
          <ProgressRing value={computedProgressPercent} size={54} strokeWidth={5} />
        </div>

        {/* Metric 2: Skills Mastered */}
        <div
          style={{
            padding: '20px',
            borderRadius: '18px',
            border: '1px solid rgb(var(--border-subtle))',
            backgroundColor: 'rgb(var(--bg-surface))',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgb(var(--bg-brand-subtle))',
              color: 'rgb(var(--text-brand))',
            }}
          >
            <Icon icon={Target} size="md" />
          </div>
          <div>
            <span
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Skills Mastered
            </span>
            <div
              style={{
                marginTop: '4px',
                fontSize: '1.5rem',
                lineHeight: '2rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-primary))',
              }}
            >
              {isLoading ? (
                <Skeleton
                  shape="rect"
                  style={{ width: '80px', height: '28px', borderRadius: '6px' }}
                />
              ) : (
                <>
                  {data?.progress.skillsMastered ?? realMasteredCount}
                  <span
                    style={{
                      fontSize: '0.9375rem',
                      color: 'rgb(var(--text-secondary))',
                      fontWeight: 500,
                    }}
                  >
                    {' '}
                    / {totalSkillsCount}
                  </span>
                </>
              )}
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-success))',
              }}
            >
              {masteries.length > 0
                ? `${String(masteries.length)} tracked skills`
                : 'Assessed competency'}
            </span>
          </div>
        </div>

        {/* Metric 3: Total Study Time */}
        <div
          style={{
            padding: '20px',
            borderRadius: '18px',
            border: '1px solid rgb(var(--border-subtle))',
            backgroundColor: 'rgb(var(--bg-surface))',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgb(var(--bg-success-subtle))',
              color: 'rgb(var(--text-success))',
            }}
          >
            <Icon icon={Clock} size="md" />
          </div>
          <div>
            <span
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Study Time Logged
            </span>
            <div
              style={{
                marginTop: '4px',
                fontSize: '1.5rem',
                lineHeight: '2rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-primary))',
              }}
            >
              {isLoading ? (
                <Skeleton
                  shape="rect"
                  style={{ width: '76px', height: '28px', borderRadius: '6px' }}
                />
              ) : (
                `${String(data?.progress.totalHoursInvested ?? 0)} hrs`
              )}
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              {data?.today.todayMinutes
                ? `${String(data.today.todayMinutes)}m studied today`
                : 'Daily sessions tracked'}
            </span>
          </div>
        </div>

        {/* Metric 4: Streak */}
        <div
          style={{
            padding: '20px',
            borderRadius: '18px',
            border: '1px solid rgb(var(--border-subtle))',
            backgroundColor: 'rgb(var(--bg-surface))',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgb(var(--bg-warning-subtle))',
              color: 'rgb(var(--text-warning))',
            }}
          >
            <Icon icon={Flame} size="md" />
          </div>
          <div>
            <span
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              Study Streak
            </span>
            <div
              style={{
                marginTop: '4px',
                fontSize: '1.5rem',
                lineHeight: '2rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-primary))',
              }}
            >
              {isLoading ? (
                <Skeleton
                  shape="rect"
                  style={{ width: '80px', height: '28px', borderRadius: '6px' }}
                />
              ) : (
                `${String(data?.today.currentStreak ?? 0)} days`
              )}
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-secondary))',
              }}
            >
              Personal best: {data?.today.longestStreak ?? 0} days
            </span>
          </div>
        </div>
      </section>

      {/* DEDICATED SECTION: Courses Completed & On Progress */}
      <section
        aria-label="Courses completed and in progress status"
        style={{
          padding: '24px 28px',
          borderRadius: '18px',
          border: '1px solid rgb(var(--border-subtle))',
          backgroundColor: 'rgb(var(--bg-surface))',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--text-brand))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <GraduationCap style={{ width: 20, height: 20 }} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.25rem',
                    lineHeight: '1.75rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-primary))',
                    letterSpacing: '-0.01em',
                  }}
                >
                  Courses &amp; Curriculum Tracks
                </h2>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 500,
                    fontVariantNumeric: 'tabular-nums',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    backgroundColor: 'rgb(var(--bg-elevated))',
                    color: 'rgb(var(--text-secondary))',
                    border: '1px solid rgb(var(--border-subtle))',
                  }}
                >
                  {allCourses.length} Enrolled
                </span>
              </div>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '0.8125rem',
                  lineHeight: '1.25rem',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Track what courses you have completed and what are currently on progress
              </p>
            </div>
          </div>

          {/* Filter Pills for Courses: All / In Progress / Completed */}
          <div
            role="tablist"
            aria-label="Filter course completion status"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '3px',
              backgroundColor: 'rgb(var(--bg-sunken))',
              borderRadius: '9999px',
              border: '1px solid rgb(var(--border-subtle))',
              gap: '4px',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={courseFilter === 'ALL'}
              onClick={() => {
                setCourseFilter('ALL')
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '28px',
                padding: '0 12px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 140ms ease',
                backgroundColor: courseFilter === 'ALL' ? 'rgb(var(--bg-surface))' : 'transparent',
                color:
                  courseFilter === 'ALL'
                    ? 'rgb(var(--text-primary))'
                    : 'rgb(var(--text-secondary))',
                boxShadow:
                  courseFilter === 'ALL' ? '0 1px 3px rgb(var(--glass-shadow) / 0.15)' : 'none',
              }}
            >
              All Courses ({allCourses.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={courseFilter === 'IN_PROGRESS'}
              onClick={() => {
                setCourseFilter('IN_PROGRESS')
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '28px',
                padding: '0 12px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 140ms ease',
                backgroundColor:
                  courseFilter === 'IN_PROGRESS' ? 'rgb(var(--bg-surface))' : 'transparent',
                color:
                  courseFilter === 'IN_PROGRESS'
                    ? 'rgb(var(--text-info))'
                    : 'rgb(var(--text-secondary))',
                boxShadow:
                  courseFilter === 'IN_PROGRESS'
                    ? '0 1px 3px rgb(var(--glass-shadow) / 0.15)'
                    : 'none',
              }}
            >
              In Progress ({inProgressCoursesCount})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={courseFilter === 'COMPLETED'}
              onClick={() => {
                setCourseFilter('COMPLETED')
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '28px',
                padding: '0 12px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 140ms ease',
                backgroundColor:
                  courseFilter === 'COMPLETED' ? 'rgb(var(--bg-surface))' : 'transparent',
                color:
                  courseFilter === 'COMPLETED'
                    ? 'rgb(var(--text-success))'
                    : 'rgb(var(--text-secondary))',
                boxShadow:
                  courseFilter === 'COMPLETED'
                    ? '0 1px 3px rgb(var(--glass-shadow) / 0.15)'
                    : 'none',
              }}
            >
              Completed ({completedCoursesCount})
            </button>
          </div>
        </div>

        {/* Notification Banner when a course is deleted */}
        {deleteMessage && (
          <div
            role="status"
            style={{
              padding: '12px 16px',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-success-subtle))',
              border: '1px solid rgb(var(--border-success-subtle))',
              color: 'rgb(var(--text-success))',
              fontSize: '0.875rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 style={{ width: 16, height: 16, flexShrink: 0 }} />
              <span>{deleteMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeleteMessage(null)
              }}
              aria-label="Dismiss message"
              style={{
                background: 'none',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '1.0625rem',
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Course Cards Grid */}
        {filteredCourses.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
              gap: '16px',
            }}
          >
            {filteredCourses.map((course) => {
              const isActiveFocus = activeCourseId
                ? course.id === activeCourseId
                : activeRoadmap?.id === course.id
              const isCompleted = course.status === 'COMPLETED'

              return (
                <div
                  key={course.id}
                  style={{
                    padding: '20px',
                    borderRadius: '14px',
                    backgroundColor: 'rgb(var(--bg-elevated))',
                    border: isActiveFocus
                      ? '1.5px solid rgb(var(--info-400))'
                      : isCompleted
                        ? '1.5px solid rgb(var(--success-500))'
                        : '1px solid rgb(var(--border-subtle))',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    boxShadow: isActiveFocus ? '0 0 12px rgb(var(--info-400) / 0.2)' : 'none',
                    transition: 'all 140ms ease',
                  }}
                >
                  {/* Top Bar: Title, Domain & Status Badges */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          marginBottom: '4px',
                        }}
                      >
                        <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-tertiary))' }}>
                          {course.domain}
                        </span>
                        {isActiveFocus && (
                          <Badge variant="brand" pill>
                            Active Focus Track
                          </Badge>
                        )}
                      </div>
                      <h3
                        style={{
                          margin: 0,
                          fontSize: '1.0625rem',
                          lineHeight: '1.5rem',
                          fontWeight: 600,
                          color: 'rgb(var(--text-primary))',
                        }}
                      >
                        {course.title}
                      </h3>
                    </div>

                    <div>
                      {isCompleted ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 8px',
                            borderRadius: '9999px',
                            backgroundColor: 'rgb(var(--bg-success-subtle))',
                            color: 'rgb(var(--text-success))',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}
                        >
                          <CheckCircle2 style={{ width: 13, height: 13 }} />
                          Completed
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 8px',
                            borderRadius: '9999px',
                            backgroundColor: 'rgb(var(--bg-info-subtle))',
                            color: 'rgb(var(--text-info))',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}
                        >
                          <Clock style={{ width: 13, height: 13 }} />
                          In Progress
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Course Progress Bar */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'rgb(var(--text-secondary))',
                        marginBottom: '6px',
                      }}
                    >
                      <span>
                        {course.completedItems} of {course.totalItems} lessons finished
                      </span>
                      <strong
                        style={{
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          color: isCompleted
                            ? 'rgb(var(--text-success))'
                            : 'rgb(var(--text-primary))',
                        }}
                      >
                        {course.progressPercent}%
                      </strong>
                    </div>

                    <div
                      style={{
                        height: '7px',
                        borderRadius: '9999px',
                        backgroundColor: 'rgb(var(--bg-sunken))',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${String(Math.min(100, course.progressPercent))}%`,
                          backgroundColor: isCompleted
                            ? 'rgb(var(--success-500))'
                            : 'rgb(var(--info-400))',
                          transition: 'width 260ms ease',
                        }}
                      />
                    </div>
                  </div>

                  {/* Metadata: Modules and Hours */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      fontSize: '0.75rem',
                      color: 'rgb(var(--text-tertiary))',
                    }}
                  >
                    <span>{course.modulesCount} modules</span>
                    <span>•</span>
                    <span>~{course.totalHours} study hours</span>
                  </div>

                  {/* Actions Bar */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      marginTop: 'auto',
                      paddingTop: '12px',
                      borderTop: '1px solid rgb(var(--border-subtle))',
                    }}
                  >
                    <div
                      style={{ display: 'inline-flex', alignItems: 'center', minHeight: '36px' }}
                    >
                      {!isActiveFocus ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            void handleSetActiveCourse(course.id)
                          }}
                          style={{ height: '36px' }}
                        >
                          <span>Set as Active Track</span>
                        </Button>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            height: '36px',
                            padding: '0 10px',
                            borderRadius: '8px',
                            backgroundColor: 'rgb(var(--bg-info-subtle))',
                            border: '1px solid rgb(var(--border-info))',
                            fontSize: '0.75rem',
                            color: 'rgb(var(--text-info))',
                            fontWeight: 600,
                          }}
                        >
                          <CheckCircle2 style={{ width: 14, height: 14 }} />
                          Currently Selected
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        minHeight: '36px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCourseToDelete(course)
                        }}
                        aria-label={`Delete course ${course.title}`}
                        title="Delete Course and its Progress"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '36px',
                          height: '36px',
                          padding: 0,
                          borderRadius: '8px',
                          border: '1px solid rgb(var(--border-subtle))',
                          backgroundColor: 'transparent',
                          color: 'rgb(var(--text-tertiary))',
                          cursor: 'pointer',
                          transition: 'all 120ms ease',
                          flexShrink: 0,
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgb(var(--bg-danger-subtle))'
                          e.currentTarget.style.borderColor = 'rgb(var(--border-danger))'
                          e.currentTarget.style.color = 'rgb(var(--text-danger))'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent'
                          e.currentTarget.style.borderColor = 'rgb(var(--border-subtle))'
                          e.currentTarget.style.color = 'rgb(var(--text-tertiary))'
                        }}
                      >
                        <Trash2 style={{ width: 15, height: 15 }} />
                      </button>

                      <Link
                        to={`/learn/${course.id}`}
                        style={{ textDecoration: 'none', display: 'inline-flex' }}
                      >
                        <Button
                          variant={isActiveFocus ? 'primary' : 'secondary'}
                          size="sm"
                          style={{ height: '36px' }}
                        >
                          <span>{isCompleted ? 'Review Course' : 'Continue Course'}</span>
                          <Icon icon={BookOpen} size="sm" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div
            style={{
              padding: '40px 24px',
              textAlign: 'center',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              color: 'rgb(var(--text-secondary))',
              fontSize: '0.875rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <GraduationCap style={{ width: 36, height: 36, color: 'rgb(var(--text-tertiary))' }} />
            <div>
              {courseFilter === 'COMPLETED' ? (
                <>
                  <strong
                    style={{
                      display: 'block',
                      color: 'rgb(var(--text-primary))',
                      marginBottom: '4px',
                    }}
                  >
                    No completed courses yet
                  </strong>
                  You have {inProgressCoursesCount} courses currently in progress. Complete all
                  modules in a track to earn your completion certification!
                </>
              ) : (
                'No courses found under this filter.'
              )}
            </div>
            {courseFilter === 'COMPLETED' && inProgressCoursesCount > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCourseFilter('IN_PROGRESS')
                }}
                style={{ marginTop: '6px' }}
              >
                <span>View In-Progress Courses</span>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Completion Estimation & Roadmap Milestone Forecast Banner */}
      <section
        aria-label="Course completion estimation"
        style={{
          padding: '24px 28px',
          borderRadius: '18px',
          border: '1px solid rgb(var(--border-subtle))',
          backgroundColor: 'rgb(var(--bg-surface))',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                color: 'rgb(var(--text-brand))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TrendingUp style={{ width: 20, height: 20 }} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.25rem',
                  lineHeight: '1.75rem',
                  fontWeight: 600,
                  color: 'rgb(var(--text-primary))',
                  letterSpacing: '-0.01em',
                }}
              >
                Estimation of Course Completion
              </h2>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '0.8125rem',
                  lineHeight: '1.25rem',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Adaptive projection calculated from your verified study cadence and remaining
                curriculum items
              </p>
            </div>
          </div>

          {formattedFinishDate && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 14px',
                borderRadius: '9999px',
                backgroundColor: 'rgb(var(--bg-brand-subtle))',
                border: '1px solid rgb(var(--border-brand-subtle))',
                color: 'rgb(var(--text-brand))',
                fontSize: '0.8125rem',
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <CalendarIcon style={{ width: 14, height: 14 }} />
              <span>Projected Finish: {formattedFinishDate}</span>
            </div>
          )}
        </div>

        {/* 3-Pillar Forecast Detail */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '16px',
          }}
        >
          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              ESTIMATED WEEKS REMAINING
            </div>
            <div
              style={{
                fontSize: '1.5rem',
                lineHeight: '2rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-primary))',
                marginTop: '4px',
              }}
            >
              {data?.progress.estimatedWeeksRemaining ?? 0} weeks
            </div>
            <div
              style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))', marginTop: '4px' }}
            >
              {data?.progress.projectionBasis ?? 'Calculated from verified lesson velocity'}
            </div>
          </div>

          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              CURRENT VELOCITY
            </div>
            <div
              style={{
                fontSize: '1.5rem',
                lineHeight: '2rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-brand))',
                marginTop: '4px',
              }}
            >
              {data?.velocity.skillsPerWeek ?? 0} skills/wk
            </div>
            <div
              style={{
                fontSize: '0.75rem',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-secondary))',
                marginTop: '4px',
              }}
            >
              Target pace: {data?.velocity.targetSkillsPerWeek ?? 2.0} skills/wk (
              {data?.velocity.trend ?? 'on_track'})
            </div>
          </div>

          <div
            style={{
              padding: '16px',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div
              style={{
                fontSize: '0.6875rem',
                lineHeight: '1rem',
                fontWeight: 600,
                letterSpacing: '0.06em',
                color: 'rgb(var(--text-tertiary))',
              }}
            >
              RECOMMENDED STUDY WINDOW
            </div>
            <div
              style={{
                fontSize: '1.25rem',
                lineHeight: '1.75rem',
                fontWeight: 600,
                letterSpacing: '-0.01em',
                fontVariantNumeric: 'tabular-nums',
                color: 'rgb(var(--text-primary))',
                marginTop: '4px',
              }}
            >
              {data?.optimalStudyTime.optimalTimeWindow ?? 'Not enough data yet'}
            </div>
            <div
              style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))', marginTop: '4px' }}
            >
              {data?.optimalStudyTime.insights ??
                'Peak quiz scores occur during evening study sessions.'}
            </div>
          </div>
        </div>

        {/* Next Lesson Direct Launch */}
        {data?.today.nextLesson && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 18px',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-sunken))',
              border: '1px solid rgb(var(--border-subtle))',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Zap style={{ width: 16, height: 16, color: 'rgb(var(--text-info))' }} />
              <span style={{ fontSize: '0.875rem', color: 'rgb(var(--text-secondary))' }}>
                Next Recommended Step:
              </span>
              <strong style={{ fontSize: '0.875rem', color: 'rgb(var(--text-primary))' }}>
                {data.today.nextLesson.title}
              </strong>
            </div>

            <Link to={data.today.nextLesson.path} style={{ textDecoration: 'none' }}>
              <Button variant="primary" size="sm">
                <span>Continue Learning</span>
                <Icon icon={BookOpen} size="sm" />
              </Button>
            </Link>
          </div>
        )}
      </section>

      {/* Integrated Study Activity Calendar & Heatmap */}
      <section aria-label="Study consistency heatmap and calendar">
        <StudyHeatmap
          days={heatmapDays}
          currentStreak={data?.today.currentStreak ?? 0}
          longestStreak={data?.today.longestStreak ?? 0}
          totalHours={data?.progress.totalHoursInvested ?? 0}
        />
      </section>

      {/* Real Skills Progress & Mastery Breakdown */}
      <section
        aria-label="Skill mastery and competency breakdown"
        style={{
          padding: '24px 28px',
          borderRadius: '18px',
          border: '1px solid rgb(var(--border-subtle))',
          backgroundColor: 'rgb(var(--bg-surface))',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'rgb(var(--bg-success-subtle))',
                color: 'rgb(var(--text-success))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Layers style={{ width: 20, height: 20 }} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.25rem',
                  lineHeight: '1.75rem',
                  fontWeight: 600,
                  color: 'rgb(var(--text-primary))',
                  letterSpacing: '-0.01em',
                }}
              >
                Progress in Skills ({masteries.length} Tracked)
              </h2>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '0.8125rem',
                  lineHeight: '1.25rem',
                  color: 'rgb(var(--text-secondary))',
                }}
              >
                Evidence-backed mastery scores (20% content, 40% quiz, 25% flashcards, 15% recency)
              </p>
            </div>
          </div>

          {/* Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter skills by mastery level"
            style={{ display: 'flex', gap: '6px' }}
          >
            {(['ALL', 'MASTERED', 'LEARNING'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={skillFilter === mode}
                onClick={() => {
                  setSkillFilter(mode)
                }}
                style={{
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  border: '1px solid rgb(var(--border-subtle))',
                  cursor: 'pointer',
                  backgroundColor:
                    skillFilter === mode
                      ? 'rgb(var(--bg-brand-subtle))'
                      : 'rgb(var(--bg-elevated))',
                  color:
                    skillFilter === mode ? 'rgb(var(--text-brand))' : 'rgb(var(--text-secondary))',
                }}
              >
                {mode === 'ALL'
                  ? 'All Skills'
                  : mode === 'MASTERED'
                    ? 'Mastered / Proficient'
                    : 'In Progress'}
              </button>
            ))}
          </div>
        </div>

        {/* Skills Cards Grid */}
        {filteredMasteries.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '14px',
            }}
          >
            {filteredMasteries.map((skill) => (
              <div
                key={skill.id || skill.skillSlug}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  backgroundColor: 'rgb(var(--bg-elevated))',
                  border: '1px solid rgb(var(--border-subtle))',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  transition: 'border-color 140ms ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '8px',
                  }}
                >
                  <div>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '0.9375rem',
                        lineHeight: '1.35rem',
                        fontWeight: 600,
                        color: 'rgb(var(--text-primary))',
                      }}
                    >
                      {skill.skillName}
                    </h3>
                    <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-tertiary))' }}>
                      {skill.domain || 'Engineering'} • Difficulty {skill.difficulty}/5
                    </span>
                  </div>
                  <Badge variant={getLevelBadgeVariant(skill.level)} pill>
                    {skill.level}
                  </Badge>
                </div>

                {/* Score Progress Bar */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: 'rgb(var(--text-secondary))',
                      marginBottom: '4px',
                    }}
                  >
                    <span>Composite Mastery</span>
                    <strong
                      style={{
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'rgb(var(--text-primary))',
                      }}
                    >
                      {skill.score}/100
                    </strong>
                  </div>
                  <div
                    style={{
                      height: '6px',
                      borderRadius: '9999px',
                      backgroundColor: 'rgb(var(--bg-sunken))',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${String(Math.min(100, skill.score))}%`,
                        backgroundColor:
                          skill.score >= 90
                            ? 'rgb(var(--mastery-mastered))'
                            : skill.score >= 70
                              ? 'rgb(var(--info-400))'
                              : skill.score >= 40
                                ? 'rgb(var(--warning-500))'
                                : 'rgb(var(--danger-500))',
                        transition: 'width 240ms ease',
                      }}
                    />
                  </div>
                </div>

                {/* Breakdown metrics & Practice CTA */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.75rem',
                    color: 'rgb(var(--text-secondary))',
                    paddingTop: '6px',
                    borderTop: '1px solid rgb(var(--border-subtle))',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span>Content: {skill.contentScore}%</span>
                    <span>Quiz: {skill.quizScore}%</span>
                    {skill.decayDays > 0 && <span>Decay: {skill.decayDays}d</span>}
                  </div>

                  <Link
                    to={`/tutor?skill=${encodeURIComponent(skill.skillSlug)}&mode=PRACTICE`}
                    style={{ textDecoration: 'none', display: 'inline-flex' }}
                  >
                    <Button variant="ghost" size="sm" style={{ height: '32px' }}>
                      <span>Practice</span>
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              padding: '32px',
              textAlign: 'center',
              borderRadius: '12px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              color: 'rgb(var(--text-secondary))',
              fontSize: '0.875rem',
            }}
          >
            No skills match the current filter. Complete learning items to advance your competency!
          </div>
        )}
      </section>

      {/* AI Weekly Synthesized Report (Slice 10 Step 10.3) */}
      {data?.weeklyReport && (
        <section aria-label="AI Weekly Synthesized Report">
          <WeeklyReportCard report={data.weeklyReport} />
        </section>
      )}

      {/* Weak Topics & Retention Forecast Grid */}
      <section
        aria-label="Retention forecast and weak topics intervention"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
          gap: '24px',
        }}
      >
        <WeakTopicsCard topics={data?.weakTopics ?? []} />

        <RetentionVelocityCard
          velocity={
            data?.velocity ?? {
              skillsPerWeek: 0,
              targetSkillsPerWeek: 2.0,
              trend: 'on_track',
              weeksActive: 1,
              totalSkillsMastered: realMasteredCount,
            }
          }
          dropOffRisk={
            data?.dropOffRisk ?? {
              riskLevel: 'LOW',
              riskScore: 0,
              factors: ['Consistent study pattern detected.'],
              recommendedAction: 'Keep up the steady momentum with today’s next scheduled lesson.',
            }
          }
          optimalStudyTime={
            data?.optimalStudyTime ?? {
              optimalTimeWindow: 'Not enough data yet',
              peakPerformanceHour: 0,
              averageSessionMinutes: 0,
              insights: 'Complete a few sessions to calibrate your peak study window.',
            }
          }
          projectedFinishDate={data?.progress.projectedFinishDate ?? null}
          estimatedWeeks={data?.progress.estimatedWeeksRemaining ?? 0}
          projectionBasis={data?.progress.projectionBasis ?? 'Calculated from verified pace.'}
          retentionCurve={retentionPoints}
        />
      </section>

      {/* Delete Course Confirmation Modal */}
      {courseToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-course-title"
          aria-describedby="delete-course-desc"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgb(var(--bg-overlay) / 0.65)',
            backdropFilter: 'blur(4px)',
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingCourse) {
              setCourseToDelete(null)
            }
          }}
        >
          <div
            style={{
              maxWidth: '520px',
              width: '100%',
              borderRadius: '16px',
              backgroundColor: 'rgb(var(--bg-surface))',
              border: '1px solid rgb(var(--border-subtle))',
              boxShadow: '0 20px 40px rgb(var(--glass-shadow) / 0.4)',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: 'rgb(var(--bg-danger-subtle))',
                  color: 'rgb(var(--text-danger))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle style={{ width: 22, height: 22 }} />
              </div>
              <div style={{ flex: 1 }}>
                <h2
                  id="delete-course-title"
                  style={{
                    margin: 0,
                    fontSize: '1.25rem',
                    lineHeight: '1.75rem',
                    fontWeight: 600,
                    color: 'rgb(var(--text-primary))',
                  }}
                >
                  Delete Course &amp; Progress
                </h2>
                <p
                  id="delete-course-desc"
                  style={{
                    margin: '6px 0 0',
                    fontSize: '0.875rem',
                    color: 'rgb(var(--text-secondary))',
                    lineHeight: 1.5,
                  }}
                >
                  Are you sure you want to delete{' '}
                  <strong style={{ fontWeight: 600, color: 'rgb(var(--text-primary))' }}>
                    "{courseToDelete.title}"
                  </strong>
                  ?
                </p>
              </div>
            </div>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: '12px',
                backgroundColor: 'rgb(var(--bg-sunken))',
                fontSize: '0.8125rem',
                color: 'rgb(var(--text-secondary))',
                lineHeight: 1.6,
                border: '1px solid rgb(var(--border-subtle))',
              }}
            >
              <div
                style={{ fontWeight: 600, color: 'rgb(var(--text-primary))', marginBottom: '6px' }}
              >
                This will permanently delete:
              </div>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                <li>This course from your enrolled tracks and curriculum database</li>
                <li>All progress records and completed lesson history for this course</li>
                <li>Second-brain notes, highlights, and tutor sessions tied to this course</li>
                <li>
                  Competencies from your Learner Model &amp; Analytics (competencies used by your
                  other active courses will remain safe)
                </li>
              </ul>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '10px',
                paddingTop: '8px',
              }}
            >
              <button
                ref={cancelButtonRef}
                type="button"
                disabled={isDeletingCourse}
                onClick={() => {
                  setCourseToDelete(null)
                }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '10px',
                  backgroundColor: 'rgb(var(--bg-elevated))',
                  border: '1px solid rgb(var(--border-subtle))',
                  color: 'rgb(var(--text-primary))',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: isDeletingCourse ? 'not-allowed' : 'pointer',
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isDeletingCourse}
                onClick={() => {
                  void handleConfirmDeleteCourse()
                }}
                style={{
                  padding: '8px 18px',
                  borderRadius: '10px',
                  backgroundColor: 'rgb(var(--bg-danger-primary))',
                  color: 'rgb(var(--text-on-brand))',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: isDeletingCourse ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  opacity: isDeletingCourse ? 0.7 : 1,
                  boxShadow: '0 2px 6px rgb(var(--danger-500) / 0.35)',
                }}
              >
                {isDeletingCourse && (
                  <Loader2
                    style={{ width: 14, height: 14, animation: 'spin 1s linear infinite' }}
                  />
                )}
                <span>{isDeletingCourse ? 'Deleting Course...' : 'Permanently Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
