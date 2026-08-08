import { useEffect, useRef } from 'react'

const FALLBACK_DURATION_SECONDS = 10.005
const EASE = 0.18
const MIN_SEEK_DELTA_SECONDS = 1 / 48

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
    let currentTime = 0
    let targetTime = 0
    let duration = FALLBACK_DURATION_SECONDS

    const seek = (seconds: number) => {
      try {
        video.currentTime = Math.min(Math.max(seconds, 0), duration)
      } catch {
        // Some browsers reject seeks before metadata is ready; the next frame retries.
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
      frameId = 0
      if (motionQuery.matches) {
        if (video.currentTime !== 0) seek(0)
        return
      }

      currentTime += (targetTime - currentTime) * EASE
      if (Math.abs(video.currentTime - currentTime) > MIN_SEEK_DELTA_SECONDS) {
        seek(currentTime)
      }
      frameId = window.requestAnimationFrame(tick)
    }

    const startTicking = () => {
      if (frameId === 0) frameId = window.requestAnimationFrame(tick)
    }

    const handleMotionPreference = () => {
      updateTarget()
      if (!motionQuery.matches) startTicking()
    }

    syncDuration()
    updateTarget()
    seek(0)

    video.addEventListener('loadedmetadata', syncDuration)
    window.addEventListener('scroll', updateTarget, { passive: true })
    window.addEventListener('resize', updateTarget)
    motionQuery.addEventListener('change', handleMotionPreference)

    startTicking()

    return () => {
      window.cancelAnimationFrame(frameId)
      video.removeEventListener('loadedmetadata', syncDuration)
      window.removeEventListener('scroll', updateTarget)
      window.removeEventListener('resize', updateTarget)
      motionQuery.removeEventListener('change', handleMotionPreference)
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
