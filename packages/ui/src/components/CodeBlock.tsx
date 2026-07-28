/**
 * CodeBlock — planner.md Slice 1, Tier 3.
 * Syntax-highlighted code + copy button + language label.
 * Highlighting is CSS-only (token classes); no runtime parser dependency.
 */

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

import { Icon } from './Icon'

export interface CodeBlockProps {
  code: string
  language?: string
  className?: string
}

export function CodeBlock({ code, language, className }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      setTimeout(() => {
        setCopied(false)
      }, 2000)
    })
  }

  return (
    <div className={['code-block', className ?? ''].filter(Boolean).join(' ')}>
      <div className="code-block__header">
        {language != null && language !== '' && (
          <span className="code-block__lang">{language}</span>
        )}
        <button
          type="button"
          className="code-block__copy"
          aria-label={copied ? 'Copied' : 'Copy code'}
          onClick={copy}
        >
          <Icon icon={copied ? Check : Copy} size="sm" />
        </button>
      </div>
      <pre className="code-block__pre">
        <code className={language != null ? `language-${language}` : undefined}>{code}</code>
      </pre>
    </div>
  )
}
