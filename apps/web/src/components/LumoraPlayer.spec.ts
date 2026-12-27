import { describe, expect, it } from 'vitest'

import { extractYouTubeId } from './LumoraPlayer'

describe('LumoraPlayer extractYouTubeId', () => {
  it('extracts ID from standard watch URL', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=ug8W0sFiVJo')).toBe('ug8W0sFiVJo')
    expect(extractYouTubeId('https://www.youtube.com/watch?v=3Kq1MIfTWCE&t=120s')).toBe(
      '3Kq1MIfTWCE',
    )
  })

  it('extracts ID from short youtu.be URL', () => {
    expect(extractYouTubeId('https://youtu.be/ug8W0sFiVJo')).toBe('ug8W0sFiVJo')
    expect(extractYouTubeId('https://youtu.be/ug8W0sFiVJo?si=xyz123')).toBe('ug8W0sFiVJo')
  })

  it('extracts ID from embed URL', () => {
    expect(extractYouTubeId('https://www.youtube.com/embed/ug8W0sFiVJo')).toBe('ug8W0sFiVJo')
  })

  it('extracts ID from shorts URL', () => {
    expect(extractYouTubeId('https://www.youtube.com/shorts/ug8W0sFiVJo')).toBe('ug8W0sFiVJo')
  })

  it('accepts raw 11-char ID', () => {
    expect(extractYouTubeId('ug8W0sFiVJo')).toBe('ug8W0sFiVJo')
  })

  it('falls back to a verified real video ID when given synthetic or missing URL', () => {
    const fromEmpty = extractYouTubeId('')
    expect(fromEmpty).toHaveLength(11)
    expect(fromEmpty).not.toContain('edu_vid')

    const fromSynthetic = extractYouTubeId('https://www.youtube.com/watch?v=edu_vid_942_m1')
    expect(fromSynthetic).toHaveLength(11)
    expect(fromSynthetic).not.toContain('edu_vid')

    const fromDemo = extractYouTubeId('yt_demo_cybersecurity')
    expect(fromDemo).toHaveLength(11)
  })
})
