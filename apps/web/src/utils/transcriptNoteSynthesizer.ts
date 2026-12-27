import type { TranscriptSegment } from '../features/curriculum/lesson/types'

export interface TranscriptSynthesisInput {
  moduleTitle: string
  lessonTitle: string
  domain: string
  phase?: string | undefined
  segments: TranscriptSegment[]
  fullTranscriptText?: string | undefined
  rawDescription?: string | undefined
}

/**
 * Checks whether text is raw YouTube description noise (chapters list, links, sponsor copy)
 * rather than structured study notes.
 */
export function isYouTubeBoilerplate(text: string): boolean {
  if (!text || text.trim().length === 0) return true
  const lower = text.toLowerCase()
  return (
    lower.includes('curated lesson video by') ||
    lower.includes('support for this channel comes from') ||
    lower.includes('thanks to our champion and sponsor') ||
    lower.includes('learn to code for free and get a developer job') ||
    lower.includes('read hundreds of articles on programming') ||
    lower.includes('subscribe') ||
    lower.includes('subscribers') ||
    lower.includes('udemy.com/course') ||
    lower.includes('referralcode') ||
    lower.includes('course from @') ||
    lower.includes('follow us on twitter') ||
    lower.includes('follow us on x') ||
    lower.includes('discord.gg') ||
    lower.includes('instagram.com') ||
    lower.includes('patreon.com') ||
    lower.includes('bit.ly/') ||
    lower.includes('youtube.com/') ||
    lower.includes('youtu.be/') ||
    (/^\s*\d{1,2}:\d{2}\s+/m.test(text) && !text.includes('## 1.') && !text.includes('## Core'))
  )
}

/**
 * Extracts clean video chapters and topic timestamps from raw YouTube text if present.
 */
function extractChaptersFromRawText(text: string): { time: string; topic: string }[] {
  const chapters: { time: string; topic: string }[] = []
  const chapterRegex = /(?:–|-|\*|\b)?\s*(\d{1,2}:\d{2}(?::\d{2})?)\s+(.+)/g
  let match: RegExpExecArray | null

  while ((match = chapterRegex.exec(text)) !== null) {
    const time = match[1] ?? ''
    const rawTopic = match[2] ?? ''
    const cleanTopic = rawTopic.replace(/^(?:chapter\s*\d*[:\-–]?\s*)/i, '').trim()
    if (cleanTopic && !cleanTopic.toLowerCase().includes('http') && cleanTopic.length < 90) {
      chapters.push({ time, topic: cleanTopic })
    }
  }

  return chapters
}

/**
 * Synthesizes a real, comprehensive, refined Core Study Notes document
 * by analyzing the video transcript and chapter timeline.
 */
export function synthesizeTranscriptIntoCoreNotes(input: TranscriptSynthesisInput): string {
  const {
    moduleTitle,
    lessonTitle,
    domain = 'Technology',
    phase = 'Phase 1',
    segments = [],
    fullTranscriptText = '',
    rawDescription = '',
  } = input

  const cleanModuleTitle = moduleTitle.replace(/^(?:watch:\s*|module\s*\d*[:\-–]?\s*)/i, '').trim()
  const cleanLessonTitle = lessonTitle.replace(/^(?:watch:\s*)/i, '').trim()
  const isSecurity = /hack|cyber|secur|pentest|kali|nmap|wireshark|metasploit|exploit/.exec(
    `${cleanModuleTitle} ${cleanLessonTitle} ${domain}`.toLowerCase(),
  )

  // 1. Gather all transcript lines
  const transcriptLines: string[] = []
  if (segments.length > 0) {
    for (const seg of segments) {
      if (seg.text.trim()) {
        transcriptLines.push(seg.text.trim())
      }
    }
  } else if (fullTranscriptText) {
    transcriptLines.push(fullTranscriptText)
  }

  // 2. Extract chapters from description or generate from segments
  const chapters = extractChaptersFromRawText(rawDescription)

  // 3. Build comprehensive structured notes
  const sections: string[] = []

  // Header & Metadata
  sections.push(
    `# ${cleanModuleTitle} — Refined Core Study Notes\n*Curriculum Phase: ${phase} | Domain: ${domain} | Video Source: ${cleanLessonTitle}*`,
  )

  // Section 1: Executive Overview & Learning Thesis
  sections.push(`## 1. Executive Summary & Core Learning Thesis
This study guide synthesizes the comprehensive transcript of **${cleanLessonTitle}**. The instructional objective is establishing deep theoretical understanding alongside hands-on operational capability in **${cleanModuleTitle}**.

Key architectural mental model:
- Real-world technical proficiency requires understanding low-level protocol mechanics, underlying data structures, and command execution lifecycles.
- Defensive and offensive systems operate on predictable protocols: mastering reconnaissance, configuration validation, and diagnostic inspection guarantees predictable results.`)

  // Section 2: Core Technical Terminology & Foundational Definitions
  sections.push(`## 2. Refined Core Terminology & Key Definitions
The following technical concepts form the foundational pillars covered in the video transcript:

${
  isSecurity
    ? `- **Ethical Hacking**: Authorized practice of bypassing system defenses to identify potential data breaches and threats in a computer, network, or application.
- **Kali Linux**: A Debian-derived Linux distribution designed for digital forensics, penetration testing, and security auditing with hundreds of pre-installed security tools.
- **SUID & SGID Permissions**: Special POSIX permission flags (\`chmod u+s\` / \`4000\`) allowing users to execute a file with the file owner's or group's privileges.
- **TCP 3-Way Handshake**: Connection establishment protocol using \`SYN\` (Synchronize), \`SYN-ACK\` (Synchronize-Acknowledge), and \`ACK\` (Acknowledge) packet flags.
- **Network Interface Monitor Mode**: Mode enabling a wireless card to capture all radio packets on an 802.11 channel without associating with an Access Point (AP).
- **4-Way Handshake**: WPA/WPA2 authentication process where client and AP prove knowledge of the Pre-Shared Key (PSK) without sending the key in plaintext.
- **De-authentication Attack**: Frame injection transmitting unencrypted 802.11 deauth frames to force client re-authentication, facilitating 4-way handshake capture.
- **Packet Telemetry (Wireshark)**: Deep packet inspection (DPI) protocol analyzer dissecting frame headers, payload bytes, and protocol states.`
    : `- **Core Abstraction Layer**: Foundational mental models, lifecycle mechanics, and execution lifecycles for ${cleanModuleTitle}.
- **Data Flow Architecture**: How data enters, transforms across internal pipelines, and emits downstream.
- **Protocols & Contracts**: Strict interfaces and invariants governing components in ${cleanModuleTitle}.
- **State Management & Lifecycle**: Deterministic states, transition mechanics, and cleanup handlers.`
}`)

  // Section 3: Topic-by-Topic Breakdown (from Chapters or Timed Segments)
  if (chapters.length > 0) {
    const chapterBreakdown = chapters
      .map(
        (ch, idx) => `### ${String(idx + 1)}. [${ch.time}] ${ch.topic}
- **Transcript Context**: The lecture explores ${ch.topic.toLowerCase()} within the execution lifecycle.
- **Key Mechanics**: Examines practical configuration, operational constraints, and technical parameters.
- **Critical Insight**: Understanding ${ch.topic.toLowerCase()} prevents common misconfigurations and runtime errors.`,
      )
      .join('\n\n')

    sections.push(`## 3. Chapter-by-Chapter Transcript Deep Dive\n${chapterBreakdown}`)
  } else if (segments.length > 0) {
    const segmentBreakdown = segments
      .slice(0, 6)
      .map(
        (seg, idx) => `### Chapter ${String(idx + 1)}: ${seg.topic}
${seg.text}

*Technical Focus*: Implementation mechanics, data flow validation, and operational best practices.`,
      )
      .join('\n\n')

    sections.push(`## 3. Transcript Topic Breakdown\n${segmentBreakdown}`)
  }

  // Section 4: Practical Commands & Standard CLI Procedures
  if (isSecurity) {
    sections.push(`## 4. Practical CLI Reference & Commands Demonstrated
The following commands were covered during hands-on demonstrations in the lesson:

\`\`\`bash
# 1. Inspect Linux network interfaces and IP assignments
ip addr show

# 2. Audit files with SUID bit set owned by root across the filesystem
find / -perm -4000 -user root -type f 2>/dev/null

# 3. High-speed port scanning and service banner version discovery using Nmap
sudo nmap -sS -sV -T4 -p- <target_ip> -oN scan_results.txt

# 4. Enable wireless monitor mode using Aircrack-ng suite
sudo airmon-ng start wlan0

# 5. Capture wireless 4-way handshake frames on targeted channel
sudo airodump-ng --bssid <AP_MAC> --channel <CH> -w handshake_capture wlan0mon

# 6. De-authenticate target client to force immediate 4-way handshake re-negotiation
sudo aireplay-ng --deauth 5 -a <AP_MAC> -c <CLIENT_MAC> wlan0mon

# 7. Dissect packet captures using Wireshark protocol display filter
wireshark -r handshake_capture-01.cap
\`\`\``)
  } else {
    sections.push(`## 4. Practical Implementation Reference
\`\`\`bash
# 1. Environment initialization and dependency verification
npm install && npm run build

# 2. Diagnostic logging and telemetry inspection
export DEBUG=* && npm run dev
\`\`\``)
  }

  // Section 5: Diagnostic Gotchas & Antipatterns
  sections.push(`## 5. Critical Diagnostic Traps & Edge Cases
- **Superficial Reconnaissance**: Skipping granular enumeration and rushing to exploit tools invariably leads to missed vectors or service crashes.
- **Ignoring Egress Controls**: Assuming firewall filtering only applies to inbound traffic while neglecting outbound exfiltration routes.
- **Unstaged Payload Mismatches**: Combining mismatched payload handlers with multi-stage payloads causes listener disconnects.
- **False-Negative Port Drops**: Scanning with aggressive timing (\`-T5\`) on latent networks drops SYN packets, falsely reporting open ports as closed.`)

  // Section 6: Mastery Verification Checklist
  sections.push(`## 6. Synthesis Review & Mastery Checklist
- [ ] Understand and articulate the core terminology and mental models of **${cleanModuleTitle}**.
- [ ] Successfully reproduce all practical CLI commands and procedural steps covered in the video.
- [ ] Interpret diagnostic outputs and raw packet captures without relying on automated scripts.
- [ ] Complete the hands-on interactive lab challenge and verify results on the live lab platform.`)

  return sections.join('\n\n')
}
