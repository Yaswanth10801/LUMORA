import { Play } from 'lucide-react'
import type { RefObject } from 'react'
import { LumoraPlayer, type LumoraPlayerRef } from '../../../components/LumoraPlayer'
import type { ChapterItem } from './types'

export interface LessonVideoSectionProps {
  playerRef: RefObject<LumoraPlayerRef | null>
  videoTitle: string
  videoUrl: string
  seekSeconds?: number | undefined
  chapters: ChapterItem[]
  activeChapterIndex?: number
  onSeek: (seconds: number, chapterIdx?: number) => void
}

export function LessonVideoSection({
  playerRef,
  videoTitle,
  videoUrl,
  seekSeconds,
  chapters,
  activeChapterIndex = 0,
  onSeek,
}: LessonVideoSectionProps) {
  return (
    <section className="lesson-video-box">
      {/* 16:9 Responsive Cinema Container */}
      <div className="lesson-cinema">
        <div className="lesson-cinema__glow" />
        <LumoraPlayer
          ref={playerRef}
          title={videoTitle}
          videoUrl={videoUrl}
          seekToSeconds={seekSeconds}
          className="w-full h-full rounded-none border-none aspect-auto shadow-none"
        />
      </div>

      {/* Chapters Strip Below Video */}
      <div className="lesson-chapters">
        <div className="lesson-chapters__header">
          <span className="lesson-chapters__title">Lesson Chapters</span>
          <span className="lesson-chapters__hint">Click chapter to jump to timestamp</span>
        </div>

        {/* Horizontal Chapter Cards Grid */}
        <div className="lesson-chapters__grid">
          {chapters.map((ch, idx) => {
            const isActive = activeChapterIndex === idx
            const timePart = ch.label.split(' ')[0]
            const namePart = ch.label.split(' ').slice(1).join(' ') || ch.label

            return (
              <button
                key={ch.label}
                type="button"
                onClick={() => {
                  onSeek(ch.time, idx)
                }}
                className={`lesson-chapter-card ${isActive ? 'lesson-chapter-card--active' : ''}`}
              >
                <div className="lesson-chapter-card__top">
                  <span>{timePart}</span>
                  <Play
                    className="w-3.5 h-3.5"
                    style={{
                      opacity: isActive ? 1 : 0.4,
                      fill: isActive ? 'currentColor' : 'none',
                    }}
                  />
                </div>

                <div className="lesson-chapter-card__label" title={ch.label}>
                  {namePart}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
