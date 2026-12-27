import {
  Flame,
  Trophy,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import type { HeatmapDay } from '../../services/analytics.service'

interface StudyHeatmapProps {
  days: HeatmapDay[]
  currentStreak: number
  longestStreak: number
  totalHours: number
}

type ViewMode = 'heatmap' | 'calendar'

export function StudyHeatmap({
  days,
  currentStreak,
  longestStreak,
  totalHours,
}: StudyHeatmapProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('calendar')
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null)
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null)

  // Calendar view state: displayed Year & Month (0-indexed: 0=Jan, 9=Oct, etc.)
  const today = useMemo(() => new Date(), [])
  const [viewYear, setViewYear] = useState<number>(today.getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth())

  // Fast map lookup by YYYY-MM-DD
  const daysMap = useMemo(() => {
    const map = new Map<string, HeatmapDay>()
    if (days.length > 0) {
      for (const d of days) {
        if (d.date) map.set(d.date, d)
      }
    }
    return map
  }, [days])

  // Active selected or hovered day to inspect
  const activeInspectedDay = useMemo(() => {
    if (selectedDateStr) {
      const existingSelected = daysMap.get(selectedDateStr)
      if (existingSelected) return existingSelected
      return {
        date: selectedDateStr,
        minutes: 0,
        count: 0,
        intensity: 0 as const,
        lessonsCompleted: 0,
        quizzesAttempted: 0,
        flashcardsReviewed: 0,
        xpEarned: 0,
      }
    }
    if (hoveredDay) return hoveredDay

    // Default to today if exists, or latest recorded day
    const todayStr = today.toISOString().split('T')[0] ?? ''
    const todayEntry = daysMap.get(todayStr)
    if (todayEntry) return todayEntry
    return days.length > 0 ? (days[days.length - 1] ?? null) : null
  }, [selectedDateStr, hoveredDay, daysMap, days, today])

  // 52-week columns for the heatmap matrix
  const weeks = useMemo(() => {
    if (days.length === 0) return []

    const columns: HeatmapDay[][] = []
    let currentWeek: HeatmapDay[] = []

    const firstDay = days[0]
    if (!firstDay) return []
    const firstDate = new Date(firstDay.date)
    const firstDayOfWeek = firstDate.getDay() // 0 = Sun
    for (let i = 0; i < firstDayOfWeek; i++) {
      currentWeek.push({
        date: '',
        minutes: 0,
        count: 0,
        intensity: 0,
      })
    }

    for (const day of days) {
      currentWeek.push(day)
      if (currentWeek.length === 7) {
        columns.push(currentWeek)
        currentWeek = []
      }
    }

    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push({
          date: '',
          minutes: 0,
          count: 0,
          intensity: 0,
        })
      }
      columns.push(currentWeek)
    }

    return columns.slice(-52)
  }, [days])

  // Calendar Grid Days for viewYear & viewMonth
  const calendarMonthData = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1)
    const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0)
    const totalDays = lastDayOfMonth.getDate()

    // Sunday = 0, Monday = 1 ... map so Monday is 0 for intuitive weekly study calendar
    let startDayOffset = firstDayOfMonth.getDay() - 1
    if (startDayOffset < 0) startDayOffset = 6

    const cells: (HeatmapDay | null)[] = []

    // Empty leading padding
    for (let i = 0; i < startDayOffset; i++) {
      cells.push(null)
    }

    let monthTotalMinutes = 0
    let activeDaysCount = 0

    // Fill month days
    for (let dayNum = 1; dayNum <= totalDays; dayNum++) {
      const monthStr = String(viewMonth + 1).padStart(2, '0')
      const dayStr = String(dayNum).padStart(2, '0')
      const dateKey = `${String(viewYear)}-${monthStr}-${dayStr}`

      const existing = daysMap.get(dateKey)
      if (existing) {
        cells.push(existing)
        monthTotalMinutes += existing.minutes
        if (existing.minutes > 0) activeDaysCount++
      } else {
        cells.push({
          date: dateKey,
          minutes: 0,
          count: 0,
          intensity: 0,
          lessonsCompleted: 0,
          quizzesAttempted: 0,
          flashcardsReviewed: 0,
          xpEarned: 0,
        })
      }
    }

    // Trailing padding to make full rows of 7
    while (cells.length % 7 !== 0) {
      cells.push(null)
    }

    return {
      cells,
      monthTotalMinutes,
      activeDaysCount,
      totalDays,
    }
  }, [viewYear, viewMonth, daysMap])

  // Month navigation helpers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleTodayMonth = () => {
    setViewYear(today.getFullYear())
    setViewMonth(today.getMonth())
    setSelectedDateStr(today.toISOString().split('T')[0] ?? null)
  }

  const monthName = useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1)
    return d.toLocaleString(undefined, { month: 'long', year: 'numeric' })
  }, [viewYear, viewMonth])

  // Get color for intensity using semantic design tokens
  const getCellColor = (intensity: number) => {
    switch (intensity) {
      case 1:
        return 'rgb(var(--info-400) / 0.25)'
      case 2:
        return 'rgb(var(--info-400) / 0.5)'
      case 3:
        return 'rgb(var(--info-400) / 0.75)'
      case 4:
        return 'rgb(var(--info-500))'
      default:
        return 'rgb(var(--bg-sunken))'
    }
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ''
    const d = new Date(dateStr + 'T00:00:00')
    return d.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  return (
    <section className="study-heatmap" aria-label="Study activity heatmap and calendar">
      {/* Header with Title, Mode Switcher & Stats */}
      <div className="study-heatmap__header">
        <div className="study-heatmap__title-group">
          <div className="study-heatmap__icon">
            <CalendarIcon style={{ width: 18, height: 18 }} />
          </div>
          <div>
            <h3 className="study-heatmap__title">Study Activity &amp; Consistency Calendar</h3>
            <p className="study-heatmap__desc">
              Daily verified study sessions, activity heatmap, and monthly consistency tracking
            </p>
          </div>
        </div>

        {/* View Switcher & Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {/* View Mode Toggle Pill */}
          <div
            role="tablist"
            aria-label="Calendar view selector"
            style={{
              display: 'inline-flex',
              padding: '3px',
              backgroundColor: 'rgb(var(--bg-sunken))',
              borderRadius: '9999px',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              onClick={() => {
                setViewMode('calendar')
              }}
              style={{
                padding: '4px 12px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 140ms ease',
                backgroundColor: viewMode === 'calendar' ? 'rgb(var(--bg-surface))' : 'transparent',
                color:
                  viewMode === 'calendar'
                    ? 'rgb(var(--text-primary))'
                    : 'rgb(var(--text-secondary))',
                boxShadow:
                  viewMode === 'calendar' ? '0 1px 3px rgb(var(--glass-shadow) / 0.15)' : 'none',
              }}
            >
              Month Calendar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'heatmap'}
              onClick={() => {
                setViewMode('heatmap')
              }}
              style={{
                padding: '4px 12px',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                transition: 'all 140ms ease',
                backgroundColor: viewMode === 'heatmap' ? 'rgb(var(--bg-surface))' : 'transparent',
                color:
                  viewMode === 'heatmap'
                    ? 'rgb(var(--text-primary))'
                    : 'rgb(var(--text-secondary))',
                boxShadow:
                  viewMode === 'heatmap' ? '0 1px 3px rgb(var(--glass-shadow) / 0.15)' : 'none',
              }}
            >
              52-Week Matrix
            </button>
          </div>

          <div className="study-heatmap__badges">
            <div className="study-heatmap__badge-streak">
              <Flame style={{ width: 14, height: 14 }} className="fill-current" />
              <span>{currentStreak} Day Streak</span>
            </div>

            <div className="study-heatmap__badge-best">
              <Trophy style={{ width: 14, height: 14 }} />
              <span>{longestStreak}d Record</span>
            </div>

            <div className="study-heatmap__badge-hours">{totalHours} hrs total</div>
          </div>
        </div>
      </div>

      {/* VIEW 1: Full Month Calendar View */}
      {viewMode === 'calendar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Calendar Month Header Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              backgroundColor: 'rgb(var(--bg-elevated))',
              borderRadius: '12px',
              border: '1px solid rgb(var(--border-subtle))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  fontSize: '1.0625rem',
                  lineHeight: '1.5rem',
                  fontWeight: 600,
                  color: 'rgb(var(--text-primary))',
                  letterSpacing: '-0.01em',
                }}
              >
                {monthName}
              </span>
              <span
                style={{
                  fontSize: '0.75rem',
                  lineHeight: '1rem',
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-secondary))',
                  padding: '2px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  border: '1px solid rgb(var(--border-subtle))',
                }}
              >
                {calendarMonthData.activeDaysCount} active days •{' '}
                {Math.round((calendarMonthData.monthTotalMinutes / 60) * 10) / 10} hrs logged
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                style={{
                  padding: '6px',
                  borderRadius: '8px',
                  border: '1px solid rgb(var(--border-subtle))',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  color: 'rgb(var(--text-primary))',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ChevronLeft style={{ width: 16, height: 16 }} />
              </button>

              <button
                type="button"
                onClick={handleTodayMonth}
                style={{
                  padding: '4px 10px',
                  borderRadius: '8px',
                  border: '1px solid rgb(var(--border-subtle))',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  color: 'rgb(var(--text-primary))',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Today
              </button>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                style={{
                  padding: '6px',
                  borderRadius: '8px',
                  border: '1px solid rgb(var(--border-subtle))',
                  backgroundColor: 'rgb(var(--bg-surface))',
                  color: 'rgb(var(--text-primary))',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ChevronRight style={{ width: 16, height: 16 }} />
              </button>
            </div>
          </div>

          {/* Month Calendar Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '6px',
            }}
          >
            {/* Days of week header */}
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((dayName) => (
              <div
                key={dayName}
                style={{
                  textAlign: 'center',
                  padding: '6px 0',
                  fontSize: '0.6875rem',
                  lineHeight: '1rem',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  color: 'rgb(var(--text-tertiary))',
                  textTransform: 'uppercase',
                }}
              >
                {dayName}
              </div>
            ))}

            {/* Calendar Cells */}
            {calendarMonthData.cells.map((cell, idx) => {
              if (!cell) {
                return (
                  <div
                    key={`empty-${String(idx)}`}
                    style={{
                      minHeight: '68px',
                      borderRadius: '10px',
                      backgroundColor: 'transparent',
                    }}
                  />
                )
              }

              const dayNumber = parseInt(cell.date.split('-')[2] ?? '1', 10)
              const isToday = cell.date === today.toISOString().split('T')[0]
              const isSelected = activeInspectedDay?.date === cell.date
              const hasActivity = cell.minutes > 0

              return (
                <button
                  key={cell.date}
                  type="button"
                  aria-label={`${formatDate(cell.date)}: ${cell.minutes > 0 ? `${String(cell.minutes)} minutes logged` : 'No study activity'}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedDateStr(cell.date)
                  }}
                  onMouseEnter={() => {
                    setHoveredDay(cell)
                  }}
                  onMouseLeave={() => {
                    setHoveredDay(null)
                  }}
                  style={{
                    minHeight: '74px',
                    borderRadius: '10px',
                    padding: '8px 6px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 120ms ease',
                    border: isSelected
                      ? '2px solid rgb(var(--text-brand))'
                      : isToday
                        ? '1.5px solid rgb(var(--info-400))'
                        : '1px solid rgb(var(--border-subtle))',
                    backgroundColor: hasActivity
                      ? getCellColor(cell.intensity)
                      : 'rgb(var(--bg-surface))',
                    boxShadow:
                      isSelected || (hasActivity && cell.intensity === 4)
                        ? '0 0 10px rgb(var(--info-400) / 0.35)'
                        : 'none',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.8125rem',
                        lineHeight: '1.125rem',
                        fontWeight: isToday || isSelected ? 600 : 500,
                        fontVariantNumeric: 'tabular-nums',
                        color:
                          isToday || isSelected
                            ? 'rgb(var(--text-info))'
                            : 'rgb(var(--text-primary))',
                      }}
                    >
                      {dayNumber}
                    </span>
                    {isToday && (
                      <span
                        style={{
                          fontSize: '0.6875rem',
                          fontWeight: 600,
                          letterSpacing: '0.04em',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          backgroundColor: 'rgb(var(--info-500))',
                          color: 'rgb(var(--text-on-brand))',
                          lineHeight: 1.2,
                        }}
                      >
                        NOW
                      </span>
                    )}
                  </div>

                  {hasActivity ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        width: '100%',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          color:
                            cell.intensity >= 3
                              ? 'rgb(var(--text-on-brand))'
                              : 'rgb(var(--text-primary))',
                          lineHeight: 1.2,
                        }}
                      >
                        {cell.minutes}m
                      </span>
                      <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                        {(cell.lessonsCompleted ?? 0) > 0 && (
                          <div
                            title={`${String(cell.lessonsCompleted ?? 0)} lesson(s) completed`}
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '50%',
                              backgroundColor: 'rgb(var(--text-success))',
                            }}
                          />
                        )}
                        {(cell.quizzesAttempted ?? 0) > 0 && (
                          <div
                            title={`${String(cell.quizzesAttempted ?? 0)} quiz(zes) taken`}
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '50%',
                              backgroundColor: 'rgb(var(--text-brand))',
                            }}
                          />
                        )}
                      </div>
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'rgb(var(--text-tertiary))' }}>
                      —
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: 52-Week GitHub Heatmap Grid */}
      {viewMode === 'heatmap' && (
        <div className="study-heatmap__scroll custom-scrollbar">
          <div className="study-heatmap__grid">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="study-heatmap__week">
                {week.map((day, dIdx) => {
                  if (!day.date) {
                    return (
                      <div
                        key={dIdx}
                        className="study-heatmap__cell"
                        style={{ backgroundColor: 'transparent', cursor: 'default' }}
                      />
                    )
                  }

                  const isHovered = activeInspectedDay?.date === day.date
                  return (
                    <button
                      key={dIdx}
                      type="button"
                      className="study-heatmap__cell"
                      aria-label={`${formatDate(day.date)}: ${day.minutes > 0 ? `${String(day.minutes)} minutes logged` : 'No study activity'}`}
                      aria-pressed={activeInspectedDay?.date === day.date}
                      style={{
                        backgroundColor: getCellColor(day.intensity),
                        boxShadow:
                          day.intensity === 4 ? '0 0 6px rgb(var(--info-400) / 0.6)' : 'none',
                        outline: isHovered ? '2px solid rgb(var(--info-400))' : 'none',
                      }}
                      onClick={() => {
                        setSelectedDateStr(day.date)
                      }}
                      onMouseEnter={() => {
                        setHoveredDay(day)
                      }}
                      onMouseLeave={() => {
                        setHoveredDay(null)
                      }}
                      title={`${formatDate(day.date)}: ${String(day.minutes)} mins studied`}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Integrated Activity Inspector Card */}
      {activeInspectedDay?.date && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '14px',
            backgroundColor: 'rgb(var(--bg-elevated))',
            border: '1px solid rgb(var(--border-subtle))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor:
                  activeInspectedDay.minutes > 0
                    ? 'rgb(var(--bg-info-subtle))'
                    : 'rgb(var(--bg-surface))',
                color:
                  activeInspectedDay.minutes > 0
                    ? 'rgb(var(--text-info))'
                    : 'rgb(var(--text-tertiary))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Clock style={{ width: 18, height: 18 }} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '0.875rem',
                  lineHeight: '1.25rem',
                  fontWeight: 600,
                  color: 'rgb(var(--text-primary))',
                }}
              >
                {formatDate(activeInspectedDay.date)}
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  lineHeight: '1rem',
                  fontVariantNumeric: 'tabular-nums',
                  color: 'rgb(var(--text-secondary))',
                  marginTop: '2px',
                }}
              >
                {activeInspectedDay.minutes > 0 ? (
                  <>
                    <strong style={{ color: 'rgb(var(--text-primary))' }}>
                      {activeInspectedDay.minutes} focus minutes logged
                    </strong>
                    {' • '}
                    {activeInspectedDay.intensity === 4
                      ? 'Maximum Focus (60m+)'
                      : activeInspectedDay.intensity >= 2
                        ? 'Target Cadence Met'
                        : 'Quick Session'}
                  </>
                ) : (
                  'No study session logged on this date.'
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {(activeInspectedDay.lessonsCompleted ?? 0) > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.75rem',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgb(var(--bg-success-subtle))',
                  color: 'rgb(var(--text-success))',
                  fontWeight: 600,
                }}
              >
                <BookOpen style={{ width: 13, height: 13 }} />
                {activeInspectedDay.lessonsCompleted} Lesson completed
              </span>
            )}

            {(activeInspectedDay.quizzesAttempted ?? 0) > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.75rem',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgb(var(--bg-brand-subtle))',
                  color: 'rgb(var(--text-brand))',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 style={{ width: 13, height: 13 }} />
                {activeInspectedDay.quizzesAttempted} Quiz attempt
              </span>
            )}

            {(activeInspectedDay.xpEarned ?? 0) > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.75rem',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  backgroundColor: 'rgb(var(--bg-warning-subtle))',
                  color: 'rgb(var(--text-warning))',
                  fontWeight: 600,
                }}
              >
                <Sparkles style={{ width: 13, height: 13 }} />+{activeInspectedDay.xpEarned} XP
              </span>
            )}
          </div>
        </div>
      )}

      {/* Footer: Legend */}
      <div className="study-heatmap__footer">
        <div style={{ fontSize: '0.75rem', color: 'rgb(var(--text-secondary))' }}>
          {viewMode === 'calendar'
            ? 'Click any calendar day to inspect detailed study minutes, lessons, and XP.'
            : 'Hover or click any cell to inspect activity for that date.'}
        </div>

        <div className="study-heatmap__legend">
          <span>Less</span>
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgb(var(--bg-sunken))' }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgb(var(--info-400) / 0.25)' }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgb(var(--info-400) / 0.5)' }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgb(var(--info-400) / 0.75)' }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgb(var(--info-500))' }}
          />
          <span>More</span>
        </div>
      </div>
    </section>
  )
}
