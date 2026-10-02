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

  // Get color for intensity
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
        return 'rgba(255, 255, 255, 0.04)' /* token-allow */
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
    <div
      className="p-5 rounded-2xl border transition-all"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.65)' /* token-allow */,
        borderColor: 'rgba(255, 255, 255, 0.08)' /* token-allow */,
        backdropFilter: 'blur(16px)',
      }}
    >
      {/* Header with stats */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'rgba(56, 189, 248, 0.15)' /* token-allow */,
              color: '#38bdf8' /* token-allow */,
            }}
          >
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h3
              className="text-sm font-bold tracking-tight"
              style={{ color: '#f8fafc' /* token-allow */ }}
            >
              Study Heatmap
            </h3>
            <p className="text-[11px]" style={{ color: '#94a3b8' /* token-allow */ }}>
              Daily focused study minutes over the past year
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Current Streak Badge */}
          <div
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{
              backgroundColor: 'rgba(249, 115, 22, 0.15)' /* token-allow */,
              color: '#fb923c' /* token-allow */,
              border: '1px solid rgba(249, 115, 22, 0.3)' /* token-allow */,
            }}
          >
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span>{currentStreak} Day Streak</span>
          </div>

          {/* Longest Streak Badge */}
          <div
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.12)' /* token-allow */,
              color: '#34d399' /* token-allow */,
              border: '1px solid rgba(16, 185, 129, 0.25)' /* token-allow */,
            }}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{longestStreak}d Best</span>
          </div>

          {/* Total Hours Badge */}
          <div
            className="px-3 py-1 rounded-full text-xs font-mono font-bold"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.05)' /* token-allow */,
              color: '#cbd5e1' /* token-allow */,
              border: '1px solid rgba(255, 255, 255, 0.1)' /* token-allow */,
            }}
          >
            {totalHours} hrs total
          </div>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-2 custom-scrollbar">
        <div className="inline-block min-w-full">
          <div className="flex gap-[3px] items-center">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((day, dIdx) => {
                  if (!day.date) {
                    return (
                      <div
                        key={dIdx}
                        className="w-[11px] h-[11px] rounded-[2px]"
                        style={{ backgroundColor: 'transparent' }}
                      />
                    )
                  }

                  const isHovered = hoveredDay?.date === day.date
                  return (
                    <div
                      key={dIdx}
                      className="w-[11px] h-[11px] rounded-[2px] cursor-pointer transition-transform hover:scale-125"
                      style={{
                        backgroundColor: getCellColor(day.intensity),
                        boxShadow:
                          day.intensity === 4
                            ? '0 0 6px rgba(56, 189, 248, 0.6)' /* token-allow */
                            : 'none',
                        outline: isHovered ? '1px solid #ffffff' /* token-allow */ : 'none',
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
      </div>

      {/* Footer: Active Tooltip & Legend */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5 text-[11px]">
        <div style={{ color: '#94a3b8' /* token-allow */ }}>
          {hoveredDay && hoveredDay.date ? (
            <span className="font-medium">
              <strong style={{ color: '#f8fafc' /* token-allow */ }}>
                {hoveredDay.minutes} minutes
              </strong>{' '}
              on {formatDate(hoveredDay.date)}
            </span>
          ) : (
            <span>Hover over any square to see details</span>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-1.5" style={{ color: '#64748b' /* token-allow */ }}>
          <span>Less</span>
          <div
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' /* token-allow */ }}
          />
          <div
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.25)' /* token-allow */ }}
          />
          <div
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.50)' /* token-allow */ }}
          />
          <div
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.75)' /* token-allow */ }}
          />
          <div
            className="w-2.5 h-2.5 rounded-[2px]"
            style={{ backgroundColor: '#38bdf8' /* token-allow */ }}
          />
          <span>More</span>
        </div>
      </div>
    </div>
  )
}
