import { describe, it, expect } from 'vitest'

import { resolveTopicVideo } from '../skills/topic-videos'

describe('Multi-Phase Distinctness & Quality Specifications', () => {
  it('guarantees strictly distinct video URLs across all modules in a roadmap with zero repetition', () => {
    const seenUrls = new Set<string>()
    const testModules = [
      'Linux Security Fundamentals',
      'Network Protocol Mechanics',
      'Port Scanning with Nmap',
      'Vulnerability Assessment',
      'Web Application Exploitation',
      'Privilege Escalation Techniques',
      'Active Directory Domain Security',
      'Defensive Hardening & Incident Response',
    ]

    testModules.forEach((modTitle, idx) => {
      const vid = resolveTopicVideo(
        'Ethical Hacking & Penetration Testing',
        idx + 1,
        modTitle,
        seenUrls,
      )

      expect(seenUrls.has(vid.url)).toBe(false)
      seenUrls.add(vid.url)
    })

    expect(seenUrls.size).toBe(testModules.length)
  })

  it('enforces all instructional videos are strictly >= 20 minutes (1200 seconds)', () => {
    const goals = [
      'Learn SQL',
      'Ethical Hacking',
      'Neural Networks',
      'Java Programming',
      'Digital Photography',
      'Growth Marketing',
    ]

    for (const goal of goals) {
      for (let modIdx = 1; modIdx <= 4; modIdx++) {
        const vid = resolveTopicVideo(goal, modIdx, `Module ${String(modIdx)}`)
        expect(vid.durationSec).toBeGreaterThanOrEqual(1200)
      }
    }
  })

  it('guarantees unique videos across SQL modules', () => {
    const seenUrls = new Set<string>()
    for (let m = 1; m <= 6; m++) {
      const vid = resolveTopicVideo(
        'Learn SQL for Data Analysis',
        m,
        `Module ${String(m)}`,
        seenUrls,
      )
      expect(seenUrls.has(vid.url)).toBe(false)
      seenUrls.add(vid.url)
    }
    expect(seenUrls.size).toBe(6)
  })
})
