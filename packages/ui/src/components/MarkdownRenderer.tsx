/**
 * MarkdownRenderer — planner.md Slice 1, Tier 3.
 * Renders AI markdown output as React elements — no dangerouslySetInnerHTML,
 * no sanitisation library needed. Supports headings, bold, italic, inline
 * code, code blocks, blockquotes, ordered/unordered lists, and paragraphs.
 */

import { type ReactNode } from 'react'

export interface MarkdownRendererProps {
  content: string
  className?: string
}

function parseInline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  // Matches **bold**, *italic*, `code` in one pass
  const re = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`)/g
  let last = 0
  let match: RegExpExecArray | null
  let key = 0
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    if (match[2] != null) parts.push(<strong key={key++}>{match[2]}</strong>)
    else if (match[3] != null) parts.push(<em key={key++}>{match[3]}</em>)
    else if (match[4] != null)
      parts.push(
        <code key={key++} className="md-inline-code">
          {match[4]}
        </code>,
      )
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

function parseBlocks(lines: string[]): ReactNode[] {
  const nodes: ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i] ?? ''

    // Fenced code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !(lines[i] ?? '').startsWith('```')) {
        codeLines.push(lines[i] ?? '')
        i++
      }
      nodes.push(
        <pre key={key++} className="md-pre" data-lang={lang || undefined}>
          <code className="md-code">{codeLines.join('\n')}</code>
        </pre>,
      )
      i++
      continue
    }

    // Heading
    const hMatch = /^(#{1,6})\s+(.+)/.exec(line)
    if (hMatch != null) {
      const level = hMatch[1]?.length ?? 1
      const Tag = `h${String(level)}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
      nodes.push(
        <Tag key={key++} className={`md-h${String(level)}`}>
          {parseInline(hMatch[2] ?? '')}
        </Tag>,
      )
      i++
      continue
    }

    // Blockquote
    if (line.startsWith('> ')) {
      const bqLines: string[] = []
      while (i < lines.length && (lines[i] ?? '').startsWith('> ')) {
        bqLines.push((lines[i] ?? '').slice(2))
        i++
      }
      nodes.push(
        <blockquote key={key++} className="md-blockquote">
          {parseBlocks(bqLines)}
        </blockquote>,
      )
      continue
    }

    // Unordered list
    if (/^[-*+]\s/.test(line)) {
      const items: ReactNode[] = []
      while (i < lines.length && /^[-*+]\s/.test(lines[i] ?? '')) {
        items.push(<li key={i}>{parseInline((lines[i] ?? '').slice(2))}</li>)
        i++
      }
      nodes.push(
        <ul key={key++} className="md-ul">
          {items}
        </ul>,
      )
      continue
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items: ReactNode[] = []
      while (i < lines.length && /^\d+\.\s/.test(lines[i] ?? '')) {
        items.push(<li key={i}>{parseInline((lines[i] ?? '').replace(/^\d+\.\s/, ''))}</li>)
        i++
      }
      nodes.push(
        <ol key={key++} className="md-ol">
          {items}
        </ol>,
      )
      continue
    }

    // Blank line
    if (line.trim() === '') {
      i++
      continue
    }

    // Paragraph — collect consecutive non-special lines
    const paraLines: string[] = []
    while (
      i < lines.length &&
      (lines[i] ?? '').trim() !== '' &&
      !/^(#{1,6}\s|```|> |[-*+]\s|\d+\.\s)/.test(lines[i] ?? '')
    ) {
      paraLines.push(lines[i] ?? '')
      i++
    }
    nodes.push(
      <p key={key++} className="md-p">
        {paraLines.flatMap((l, li) =>
          li < paraLines.length - 1
            ? [...parseInline(l), <br key={`br-${String(li)}`} />]
            : parseInline(l),
        )}
      </p>,
    )
  }

  return nodes
}

export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const lines = content.split('\n')
  return (
    <div className={['md-renderer', className ?? ''].filter(Boolean).join(' ')}>
      {parseBlocks(lines)}
    </div>
  )
}
