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
    <section className="space-y-4">
      {/* 16:9 Responsive Cinema Container */}
      <div
        className="w-full relative rounded-2xl sm:rounded-3xl overflow-hidden border shadow-xl transition-all"
        style={{
          backgroundColor: 'rgb(var(--bg-canvas))',
          borderColor: 'rgb(var(--border-subtle))',
        }}
      >
        {/* Subtle Ambient Backlight Glow */}
        <div
          className="absolute -inset-1 rounded-3xl blur-2xl opacity-30 pointer-events-none -z-10"
          style={{
            background:
              'radial-gradient(ellipse at top, rgb(var(--bg-brand-primary) / 0.35), transparent 70%)',
          }}
        />

        <div className="aspect-[16/9] w-full bg-black">
          <LumoraPlayer
            ref={playerRef}
            title={videoTitle}
            videoUrl={videoUrl}
            seekToSeconds={seekSeconds}
            className="w-full h-full rounded-none border-none aspect-auto shadow-none"
          />
        </div>
      </div>

      {/* Chapters Strip Below Video */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span
            className="text-xs uppercase font-bold tracking-wider"
            style={{ color: 'rgb(var(--text-secondary))' }}
          >
            Lesson Chapters
          </span>
          <span className="text-[11px] font-medium" style={{ color: 'rgb(var(--text-tertiary))' }}>
            Click chapter to jump to timestamp
          </span>
        </div>

        {/* Horizontal Chapter Cards Grid / Scroll */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {chapters.map((ch, idx) => {
            const isActive = activeChapterIndex === idx
            return (
              <button
                key={ch.label}
                type="button"
                onClick={() => {
                  onSeek(ch.time, idx)
                }}
                className={`text-left p-2.5 rounded-xl border transition-all group flex flex-col justify-between gap-1 hover:scale-[1.02] cursor-pointer ${
                  isActive ? 'shadow-sm' : ''
                }`}
                style={{
                  backgroundColor: isActive
                    ? 'rgb(var(--bg-brand-subtle))'
                    : 'rgb(var(--bg-surface))',
                  borderColor: isActive ? 'rgb(var(--border-brand))' : 'rgb(var(--border-subtle))',
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                  <span
                    style={{
                      color: isActive ? 'rgb(var(--text-brand))' : 'rgb(var(--text-secondary))',
                    }}
                  >
                    {ch.label.split(' ')[0]}
                  </span>
                  <Play
                    className={`w-3 h-3 transition-opacity ${
                      isActive
                        ? 'opacity-100 fill-current text-brand'
                        : 'opacity-0 group-hover:opacity-100 text-secondary'
                    }`}
                  />
                </div>

                <div
                  className="text-xs font-semibold truncate leading-tight"
                  style={{
                    color: isActive ? 'rgb(var(--text-primary))' : 'rgb(var(--text-secondary))',
                  }}
                  title={ch.label}
                >
                  {ch.label.split(' ').slice(1).join(' ') || ch.label}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
