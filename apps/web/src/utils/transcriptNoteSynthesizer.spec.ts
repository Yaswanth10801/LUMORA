import { describe, expect, it } from 'vitest'

import {
  isYouTubeBoilerplate,
  synthesizeTranscriptIntoCoreNotes,
} from './transcriptNoteSynthesizer'

describe('transcriptNoteSynthesizer', () => {
  describe('isYouTubeBoilerplate', () => {
    it('detects standard YouTube description boilerplate', () => {
      const sample = `
        Curated lesson video by freeCodeCamp.org.
        Support for this channel comes from our sponsors.
        Subscribe to our channel for more programming tutorials!
        Follow us on twitter: https://twitter.com/example
      `
      expect(isYouTubeBoilerplate(sample)).toBe(true)
    })

    it('detects raw timestamp chapter lists', () => {
      const sample = `
        0:00 Introduction
        2:15 Setting up Kali Linux
        14:30 Port Scanning with Nmap
        28:45 Wireshark Protocol Analysis
      `
      expect(isYouTubeBoilerplate(sample)).toBe(true)
    })

    it('identifies genuine refined study notes as non-boilerplate', () => {
      const realNotes = `
# Ethical Hacking Foundations — Refined Core Study Notes
*Curriculum Phase: Phase 1 | Domain: Cybersecurity*

## 1. Executive Summary & Core Learning Thesis
This study guide synthesizes the comprehensive transcript of Hands-On Cybersecurity.

## 2. Refined Core Terminology & Key Definitions
- **Ethical Hacking**: Authorized penetration testing to discover security flaws.
- **SUID Permissions**: Special bit allowing execution with file owner privileges.
      `
      expect(isYouTubeBoilerplate(realNotes)).toBe(false)
    })
  })

  describe('synthesizeTranscriptIntoCoreNotes', () => {
    it('synthesizes structured notes from real cybersecurity transcript chapters', () => {
      const notes = synthesizeTranscriptIntoCoreNotes({
        moduleTitle: 'Watch: Hands-On Cybersecurity and Ethical Hacking – Full Course',
        lessonTitle: 'Core Study Notes: Ethical Hacking Foundations & Core Terminology',
        domain: 'Cybersecurity & Ethical Hacking',
        phase: 'Phase 1: Foundations',
        segments: [
          {
            id: 'seg-1',
            start: 0,
            end: 180,
            topic: 'Introduction to Ethical Hacking & Kali Linux',
            text: 'In this session we cover foundational ethical hacking principles, permissions, and Kali Linux tooling.',
          },
          {
            id: 'seg-2',
            start: 180,
            end: 450,
            topic: 'Network Scanning & Port Enumeration',
            text: 'We demonstrate Nmap SYN stealth scans and Wireshark packet capture.',
          },
        ],
        rawDescription: `
          0:00 Introduction to Ethical Hacking
          15:20 Linux Permissions & SUID Bits
          45:10 Nmap Port Scanning
          1:12:00 Wireshark Packet Analysis
        `,
      })

      expect(notes).toContain('Refined Core Study Notes')
      expect(notes).toContain('Executive Summary & Core Learning Thesis')
      expect(notes).toContain('Refined Core Terminology & Key Definitions')
      expect(notes).toContain('SUID & SGID Permissions')
      expect(notes).toContain('TCP 3-Way Handshake')
      expect(notes).toContain('Practical CLI Reference & Commands Demonstrated')
      expect(notes).toContain('find / -perm -4000 -user root')
      expect(notes).toContain('sudo nmap -sS -sV')
      expect(notes).toContain('Chapter-by-Chapter Transcript Deep Dive')
      expect(notes).toContain('Synthesis Review & Mastery Checklist')
    })
  })
})
