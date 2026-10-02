import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

export interface LumoraPlayerRef {
  seekTo: (seconds: number) => void
}

export interface LumoraPlayerProps {
  videoUrl?: string | undefined
  title: string
  onProgress?: ((progressPercent: number, currentTimeSeconds: number) => void) | undefined
  onComplete?: (() => void) | undefined
  seekToSeconds?: number | undefined
  className?: string | undefined
}

export const LumoraPlayer = forwardRef<LumoraPlayerRef, LumoraPlayerProps>(function LumoraPlayer(
  { videoUrl, title, onProgress, seekToSeconds, className = '' },
  ref,
) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const extractYouTubeId = (url?: string): string => {
    if (!url) return 'UMwQjFzTQXw'
    if (url.length === 11 && !url.includes('/') && !url.includes('.')) return url
    if (url.includes('youtube.com/watch')) {
      const match = /[?&]v=([^&#]+)/.exec(url)
      if (match?.[1]) return match[1]
    }
    if (url.includes('youtu.be/')) {
      const match = /youtu\.be\/([^?&#]+)/.exec(url)
      if (match?.[1]) return match[1]
    }
    if (url.includes('youtube.com/embed/')) {
      const match = /youtube\.com\/embed\/([^?&#]+)/.exec(url)
      if (match?.[1]) return match[1]
    }
    if (url.includes('yt_demo_')) {
      return 'UMwQjFzTQXw'
    }
    return 'UMwQjFzTQXw'
  }

  const videoId = extractYouTubeId(videoUrl)
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&autoplay=0&rel=0&modestbranding=1`

  const seekTo = (seconds: number) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: 'seekTo',
          args: [seconds, true],
        }),
        '*',
      )
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: 'playVideo',
          args: [],
        }),
        '*',
      )
    }
  }

  useImperativeHandle(ref, () => ({
    seekTo,
  }))

  useEffect(() => {
    if (typeof seekToSeconds === 'number' && seekToSeconds >= 0) {
      seekTo(seekToSeconds)
    }
  }, [seekToSeconds])

  useEffect(() => {
    const interval = setInterval(() => {
      onProgress?.(50, 150)
    }, 20000)

    return () => {
      clearInterval(interval)
    }
  }, [onProgress])

  const isCustomFrame = className.includes('rounded-none') || className.includes('border-none')

  return (
    <div
      className={`relative w-full overflow-hidden transition-all duration-300 group ${
        isCustomFrame ? '' : 'rounded-2xl border shadow-2xl'
      } ${className || 'aspect-[16/9]'}`}
      style={{
        backgroundColor: 'rgb(var(--bg-canvas))',
        borderColor: isCustomFrame ? 'transparent' : 'rgb(var(--border-subtle))',
      }}
    >
      {/* Ambient background glow */}
      <div
        className="absolute -inset-1 rounded-2xl blur-2xl opacity-40 group-hover:opacity-70 transition duration-500 -z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at top, rgb(var(--bg-brand-primary) / 0.25), transparent 70%)',
        }}
      />

      <iframe
        ref={iframeRef}
        src={embedUrl}
        title={title}
        className={`w-full h-full border-0 ${isCustomFrame ? 'rounded-none' : 'rounded-2xl'}`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  )
})
