import React from 'react'

interface TutorMarkdownProps {
  content: string
}

/**
 * Lightweight, high-contrast, accessible Markdown renderer for AI Tutor responses.
 * Formats headings, bullet points, numbered lists, blockquotes, code blocks, bold, and checklists.
 */
export const TutorMarkdown: React.FC<TutorMarkdownProps> = ({ content }) => {
  if (!content) return null

  // Split by code blocks first
  const blocks = content.split(/(```[\s\S]*?```)/g)

  return (
    <div className="tutor-markdown">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```')) {
          const match = /```(\w*)\n?([\s\S]*?)```/.exec(block)
          const lang = match?.[1] ?? ''
          const code = (match?.[2] ?? block.slice(3, -3)).trim()

          return (
            <div key={`cb-${String(bIdx)}`} className="tutor-code-block">
              {lang && (
                <div className="tutor-code-header">
                  <span>{lang}</span>
                </div>
              )}
              <pre>
                <code>{code}</code>
              </pre>
            </div>
          )
        }

        // Parse lines in regular text block
        const lines = block.split(/\r?\n/)
        const renderedElements: React.ReactNode[] = []
        let currentListItems: React.ReactNode[] = []
        let listType: 'ul' | 'ol' | null = null

        const flushList = () => {
          if (currentListItems.length > 0) {
            if (listType === 'ol') {
              renderedElements.push(
                <ol key={`ol-${String(renderedElements.length)}`}>{currentListItems}</ol>,
              )
            } else {
              renderedElements.push(
                <ul key={`ul-${String(renderedElements.length)}`}>{currentListItems}</ul>,
              )
            }
            currentListItems = []
            listType = null
          }
        }

        lines.forEach((line, lineIdx) => {
          const trimmed = line.trim()
          if (!trimmed) {
            flushList()
            return
          }

          // Heading 1
          if (trimmed.startsWith('# ')) {
            flushList()
            renderedElements.push(
              <h2 key={`h1-${String(lineIdx)}`} className="tutor-md-h1">
                {renderInline(trimmed.slice(2))}
              </h2>,
            )
            return
          }

          // Heading 2
          if (trimmed.startsWith('## ')) {
            flushList()
            renderedElements.push(
              <h3 key={`h2-${String(lineIdx)}`} className="tutor-md-h2">
                {renderInline(trimmed.slice(3))}
              </h3>,
            )
            return
          }

          // Heading 3
          if (trimmed.startsWith('### ')) {
            flushList()
            renderedElements.push(
              <h4 key={`h3-${String(lineIdx)}`} className="tutor-md-h3">
                {renderInline(trimmed.slice(4))}
              </h4>,
            )
            return
          }

          // Checklist: - [ ] or - [x]
          const checkMatch = /^-\s*\[([ xX])\]\s*(.*)$/.exec(trimmed)
          if (checkMatch) {
            flushList()
            const isChecked = (checkMatch[1] ?? '').toLowerCase() === 'x'
            const labelText = checkMatch[2] ?? ''
            renderedElements.push(
              <div key={`check-${String(lineIdx)}`} className="tutor-md-check">
                <input type="checkbox" checked={isChecked} readOnly />
                <span>{renderInline(labelText)}</span>
              </div>,
            )
            return
          }

          // Bullet list item
          if (/^[-*]\s+/.test(trimmed)) {
            if (listType !== 'ul') {
              flushList()
              listType = 'ul'
            }
            const itemText = trimmed.replace(/^[-*]\s+/, '')
            currentListItems.push(<li key={`li-${String(lineIdx)}`}>{renderInline(itemText)}</li>)
            return
          }

          // Numbered list item
          const numMatch = /^(\d+)\.\s+(.*)$/.exec(trimmed)
          if (numMatch) {
            if (listType !== 'ol') {
              flushList()
              listType = 'ol'
            }
            const itemText = numMatch[2] ?? ''
            currentListItems.push(<li key={`oli-${String(lineIdx)}`}>{renderInline(itemText)}</li>)
            return
          }

          // Blockquote
          if (trimmed.startsWith('> ')) {
            flushList()
            renderedElements.push(
              <blockquote key={`bq-${String(lineIdx)}`}>
                {renderInline(trimmed.slice(2))}
              </blockquote>,
            )
            return
          }

          // Normal paragraph
          flushList()
          renderedElements.push(<p key={`p-${String(lineIdx)}`}>{renderInline(trimmed)}</p>)
        })

        flushList()

        return <React.Fragment key={`block-${String(bIdx)}`}>{renderedElements}</React.Fragment>
      })}
    </div>
  )
}

function renderInline(text: string): React.ReactNode {
  // Bold **text**
  // Inline code `code`
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g)

  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={i} className="tutor-inline-code">
          {part.slice(1, -1)}
        </code>
      )
    }
    return part
  })
}
