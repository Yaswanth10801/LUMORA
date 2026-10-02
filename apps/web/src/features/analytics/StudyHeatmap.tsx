import { useMemo, useState } from 'react'
import { Flame, Trophy, Calendar } from 'lucide-react'
import type { HeatmapDay } from '../../services/analytics.service'

interface StudyHeatmapProps {
  days: HeatmapDay[]
  currentStreak: number
  longestStreak: number
  totalHours: number
}

export function StudyHeatmap({
  days,
  currentStreak,
  longestStreak,
  totalHours,
}: StudyHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null)

  // Chunk days into weeks (columns of 7 days: Sun=0 to Sat=6)
  const weeks = useMemo(() => {
    if (!days || days.length === 0) return []

    const columns: HeatmapDay[][] = []
    let currentWeek: HeatmapDay[] = []

    // Pad beginning of first week to align with correct day of week
    const firstDate = new Date(days[0]!.date)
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

    // Keep the most recent 52 weeks
    return columns.slice(-52)
  }, [days])

  // Get color for intensity using semantic theme tokens
  const getCellColor = (intensity: number) => {
    switch (intensity) {
      case 1:
        return 'rgba(56, 189, 248, 0.25)' /* token-allow */
      case 2:
        return 'rgba(56, 189, 248, 0.50)' /* token-allow */
      case 3:
        return 'rgba(56, 189, 248, 0.75)' /* token-allow */
      case 4:
        return '#38bdf8' /* token-allow */
      default:
        return 'rgba(255, 255, 255, 0.05)' /* token-allow */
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
    <section className="study-heatmap" aria-label="Study activity heatmap">
      {/* Header with stats */}
      <div className="study-heatmap__header">
        <div className="study-heatmap__title-group">
          <div className="study-heatmap__icon">
            <Calendar style={{ width: 18, height: 18 }} />
          </div>
          <div>
            <h3 className="study-heatmap__title">Study Activity Heatmap</h3>
            <p className="study-heatmap__desc">Daily focused study minutes over the past year</p>
          </div>
        </div>

        <div className="study-heatmap__badges">
          {/* Current Streak Badge */}
          <div className="study-heatmap__badge-streak">
            <Flame style={{ width: 14, height: 14 }} className="fill-current" />
            <span>{currentStreak} Day Streak</span>
          </div>

          {/* Longest Streak Badge */}
          <div className="study-heatmap__badge-best">
            <Trophy style={{ width: 14, height: 14 }} />
            <span>{longestStreak}d Record</span>
          </div>

          {/* Total Hours Badge */}
          <div className="study-heatmap__badge-hours">{totalHours} hrs total</div>
        </div>
      </div>

      {/* Heatmap Grid */}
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

                const isHovered = hoveredDay?.date === day.date
                return (
                  <div
                    key={dIdx}
                    className="study-heatmap__cell"
                    style={{
                      backgroundColor: getCellColor(day.intensity),
                      boxShadow:
                        day.intensity === 4
                          ? '0 0 6px rgba(56, 189, 248, 0.6)' /* token-allow */
                          : 'none',
                      outline: isHovered ? '1.5px solid #ffffff' /* token-allow */ : 'none',
                    }}
                    onMouseEnter={() => setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    title={`${formatDate(day.date)}: ${day.minutes} mins studied`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Footer: Tooltip & Legend */}
      <div className="study-heatmap__footer">
        <div>
          {hoveredDay && hoveredDay.date ? (
            <span>
              <strong style={{ color: 'rgb(var(--text-primary))' }}>
                {hoveredDay.minutes} minutes
              </strong>{' '}
              on {formatDate(hoveredDay.date)}
            </span>
          ) : (
            <span>Hover over any calendar cell to view daily study time</span>
          )}
        </div>

        {/* Legend */}
        <div className="study-heatmap__legend">
          <span>Less</span>
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' /* token-allow */ }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.25)' /* token-allow */ }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.50)' /* token-allow */ }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.75)' /* token-allow */ }}
          />
          <div
            className="study-heatmap__legend-dot"
            style={{ backgroundColor: '#38bdf8' /* token-allow */ }}
          />
          <span>More</span>
        </div>
      </div>
    </section>
  )
}
