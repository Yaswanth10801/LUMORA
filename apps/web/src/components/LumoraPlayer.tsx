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

  const isCustomFrame =
    className.includes('rounded-none') ||
    className.includes('border-none') ||
    className.includes('lesson-cinema')

  return (
    <div
      className={`lumora-player ${isCustomFrame ? 'lumora-player--custom' : ''} ${className}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backgroundColor: 'rgb(var(--bg-canvas))',
        borderRadius: isCustomFrame ? '0' : '20px',
        border: isCustomFrame ? 'none' : '1px solid rgb(var(--border-subtle))',
        boxShadow: isCustomFrame ? 'none' : '0 20px 50px -10px rgb(var(--glass-shadow) / 0.3)',
      }}
    >
      {/* Ambient background glow for standalone player */}
      {!isCustomFrame && (
        <div
          style={{
            position: 'absolute',
            inset: '-8px',
            borderRadius: '28px',
            filter: 'blur(24px)',
            opacity: 0.35,
            pointerEvents: 'none',
            zIndex: 0,
            background:
              'radial-gradient(ellipse at top, rgb(var(--bg-brand-primary) / 0.25), transparent 70%)',
          }}
        />
      )}

      <iframe
        ref={iframeRef}
        src={embedUrl}
        title={title}
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          flex: 1,
          border: 'none',
          display: 'block',
          borderRadius: isCustomFrame ? '0' : '20px',
        }}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  )
})
