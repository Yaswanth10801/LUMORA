import { useEffect, useRef } from 'react'

const FALLBACK_DURATION_SECONDS = 10.005
const EASE_FACTOR = 0.12 // Lerp smoothing factor for scroll inertia
const MIN_SEEK_DELTA_SECONDS = 0.02 // ~1/50th second threshold to prevent micro-seek locks

function getScrollProgress() {
  const scrollRange = document.documentElement.scrollHeight - window.innerHeight
  if (scrollRange <= 0) return 0
  return Math.min(Math.max(window.scrollY / scrollRange, 0), 1)
}

export function ScrollVideoBackground() {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frameId = 0
    let targetTime = 0
    let smoothedTime = 0
    let duration = FALLBACK_DURATION_SECONDS
    let isSeeking = false
    let pendingSeekTime: number | null = null

    // Safe seek function that avoids interrupting hardware video decoder
    const performSeek = (seconds: number) => {
      const clamped = Math.min(Math.max(seconds, 0), duration)

      if (video.seeking || isSeeking) {
        pendingSeekTime = clamped
        return
      }

      isSeeking = true
      pendingSeekTime = null

      try {
        if (
          'fastSeek' in video &&
          typeof (video as unknown as { fastSeek: (t: number) => void }).fastSeek === 'function'
        ) {
          ;(video as unknown as { fastSeek: (t: number) => void }).fastSeek(clamped)
        } else {
          video.currentTime = clamped
        }
      } catch {
        isSeeking = false
      }
    }

    const handleSeeked = () => {
      isSeeking = false
      if (pendingSeekTime !== null) {
        const nextTime = pendingSeekTime
        pendingSeekTime = null
        performSeek(nextTime)
      }
    }

    const updateTarget = () => {
      targetTime = getScrollProgress() * duration
    }

    const syncDuration = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        duration = video.duration
        updateTarget()
      }
    }

    const tick = () => {
      if (motionQuery.matches) {
        if (video.currentTime !== 0) performSeek(0)
        return
      }

      // Smooth lerp to interpolate scroll jumps
      const diff = targetTime - smoothedTime
      if (Math.abs(diff) > 0.0001) {
        smoothedTime += diff * EASE_FACTOR
      } else {
        smoothedTime = targetTime
      }

      // Seek only if delta is larger than threshold to prevent decoder stutter
      if (Math.abs(video.currentTime - smoothedTime) >= MIN_SEEK_DELTA_SECONDS) {
        performSeek(smoothedTime)
      }

      frameId = window.requestAnimationFrame(tick)
    }

    syncDuration()
    updateTarget()

    // Prime the video element decoder
    video.pause()

    video.addEventListener('loadedmetadata', syncDuration)
    video.addEventListener('seeked', handleSeeked)
    window.addEventListener('scroll', updateTarget, { passive: true })
    window.addEventListener('resize', updateTarget)
    motionQuery.addEventListener('change', updateTarget)

    frameId = window.requestAnimationFrame(tick)

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      video.removeEventListener('loadedmetadata', syncDuration)
      video.removeEventListener('seeked', handleSeeked)
      window.removeEventListener('scroll', updateTarget)
      window.removeEventListener('resize', updateTarget)
      motionQuery.removeEventListener('change', updateTarget)
    }
  }, [])

  return (
    <div className="scroll-video-bg" aria-hidden="true">
      <video
        ref={videoRef}
        className="scroll-video-bg__media"
        src="/lumora-scroll-background.mp4"
        muted
        playsInline
        preload="auto"
      />
      <div className="scroll-video-bg__wash" />
    </div>
  )
}
