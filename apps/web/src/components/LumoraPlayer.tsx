import { useEffect, useRef } from 'react'

export interface LumoraPlayerProps {
  videoUrl?: string
  title: string
  onProgress?: (progressPercent: number, currentTimeSeconds: number) => void
  onComplete?: () => void
}

export function LumoraPlayer({ videoUrl, title, onProgress }: LumoraPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const interval = setInterval(() => {
      onProgress?.(45, 120)
    }, 15000)

    return () => {
      clearInterval(interval)
    }
  }, [onProgress])

  const getEmbedUrl = (url?: string) => {
    if (!url) return 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    if (url.includes('youtube.com/watch?v=')) {
      const id = url.split('v=')[1]?.split('&')[0]
      return `https://www.youtube-nocookie.com/embed/${id ?? ''}?enablejsapi=1`
    }
    return url
  }

  return (
    <div
      ref={containerRef}
      className="w-full aspect-video rounded-2xl overflow-hidden shadow-2xl border relative"
    >
      <iframe
        src={getEmbedUrl(videoUrl)}
        title={title}
        className="w-full h-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
}
