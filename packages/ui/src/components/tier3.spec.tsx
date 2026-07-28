/**
 * Tier 3 Lumora-specific component tests — planner.md Slice 1, Step 1.2.
 * A11y contract + headline behaviour. No pixel assertions.
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

import { CitationChip } from './CitationChip'
import { CodeBlock } from './CodeBlock'
import { MarkdownRenderer } from './MarkdownRenderer'
import { SkillChip } from './SkillChip'
import { StreakFlame } from './StreakFlame'
import { StreamingText } from './StreamingText'
import { XpBar } from './XpBar'

// ── SkillChip ────────────────────────────────────────────────────

describe('SkillChip', () => {
  it('renders label and accessible name with mastery level', () => {
    render(<SkillChip label="TypeScript" level={3} />)
    expect(screen.getByLabelText('TypeScript — Proficient')).toBeInTheDocument()
    expect(screen.getByText('TypeScript')).toBeInTheDocument()
  })

  it('applies level modifier class', () => {
    const { container } = render(<SkillChip label="React" level={4} />)
    expect(container.firstChild).toHaveClass('skill-chip--level-4')
  })

  it('renders 4 dots with correct filled count', () => {
    const { container } = render(<SkillChip label="CSS" level={2} />)
    const filled = container.querySelectorAll('.skill-chip__dot.is-filled')
    const empty = container.querySelectorAll('.skill-chip__dot:not(.is-filled)')
    expect(filled).toHaveLength(2)
    expect(empty).toHaveLength(2)
  })

  it('level 0 has no filled dots', () => {
    const { container } = render(<SkillChip label="Rust" level={0} />)
    expect(container.querySelectorAll('.skill-chip__dot.is-filled')).toHaveLength(0)
  })
})

// ── StreakFlame ──────────────────────────────────────────────────

describe('StreakFlame', () => {
  it('renders accessible label with day count', () => {
    render(<StreakFlame days={12} />)
    expect(screen.getByLabelText('12-day streak')).toBeInTheDocument()
  })

  it('adds active modifier when active', () => {
    const { container } = render(<StreakFlame days={5} active />)
    expect(container.firstChild).toHaveClass('streak-flame--active')
  })

  it('omits active modifier when inactive', () => {
    const { container } = render(<StreakFlame days={0} active={false} />)
    expect(container.firstChild).not.toHaveClass('streak-flame--active')
  })
})

// ── XpBar ────────────────────────────────────────────────────────

describe('XpBar', () => {
  it('renders accessible label with level and xp', () => {
    render(<XpBar level={5} xp={320} xpMax={500} />)
    expect(screen.getByLabelText('Level 5 — 320 of 500 XP')).toBeInTheDocument()
  })

  it('renders a progressbar with correct value', () => {
    render(<XpBar level={3} xp={250} xpMax={500} />)
    const bar = screen.getByRole('progressbar', { name: /XP progress to level 4/i })
    expect(bar).toHaveAttribute('aria-valuenow', '50')
  })

  it('handles xpMax=0 without division error', () => {
    render(<XpBar level={1} xp={0} xpMax={0} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '0')
  })
})

// ── CitationChip ─────────────────────────────────────────────────

describe('CitationChip', () => {
  it('renders with accessible label', () => {
    render(<CitationChip index={1} onOpen={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Source 1' })).toBeInTheDocument()
  })

  it('calls onOpen with the index on click', () => {
    const onOpen = vi.fn()
    render(<CitationChip index={3} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onOpen).toHaveBeenCalledWith(3)
  })

  it('displays the index number', () => {
    render(<CitationChip index={7} onOpen={vi.fn()} />)
    expect(screen.getByText('7')).toBeInTheDocument()
  })
})

// ── StreamingText ────────────────────────────────────────────────

describe('StreamingText', () => {
  it('renders text content', () => {
    render(<StreamingText text="Hello world" />)
    expect(screen.getByText(/Hello world/)).toBeInTheDocument()
  })

  it('shows cursor when streaming', () => {
    const { container } = render(<StreamingText text="Loading…" streaming />)
    expect(container.querySelector('.streaming-text__cursor')).toBeInTheDocument()
  })

  it('hides cursor when not streaming', () => {
    const { container } = render(<StreamingText text="Done" streaming={false} />)
    expect(container.querySelector('.streaming-text__cursor')).not.toBeInTheDocument()
  })

  it('has aria-live polite', () => {
    const { container } = render(<StreamingText text="text" />)
    expect(container.firstChild).toHaveAttribute('aria-live', 'polite')
  })
})

// ── MarkdownRenderer ─────────────────────────────────────────────

describe('MarkdownRenderer', () => {
  it('renders a paragraph', () => {
    render(<MarkdownRenderer content="Hello world" />)
    expect(screen.getByText('Hello world')).toBeInTheDocument()
  })

  it('renders bold text', () => {
    render(<MarkdownRenderer content="This is **bold** text" />)
    expect(screen.getByText('bold').tagName).toBe('STRONG')
  })

  it('renders italic text', () => {
    render(<MarkdownRenderer content="This is *italic* text" />)
    expect(screen.getByText('italic').tagName).toBe('EM')
  })

  it('renders inline code', () => {
    render(<MarkdownRenderer content="Use `npm install`" />)
    expect(screen.getByText('npm install').tagName).toBe('CODE')
  })

  it('renders a heading', () => {
    render(<MarkdownRenderer content="## Section Title" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Section Title' })).toBeInTheDocument()
  })

  it('renders a fenced code block', () => {
    render(<MarkdownRenderer content={'```ts\nconst x = 1\n```'} />)
    expect(screen.getByText('const x = 1')).toBeInTheDocument()
  })

  it('renders an unordered list', () => {
    render(<MarkdownRenderer content={'- item one\n- item two'} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('renders a blockquote', () => {
    const { container } = render(<MarkdownRenderer content="> A quote" />)
    expect(container.querySelector('blockquote')).toBeInTheDocument()
  })
})

// ── CodeBlock ────────────────────────────────────────────────────

describe('CodeBlock', () => {
  it('renders code content', () => {
    render(<CodeBlock code="const x = 1" />)
    expect(screen.getByText('const x = 1')).toBeInTheDocument()
  })

  it('renders language label when provided', () => {
    render(<CodeBlock code="x = 1" language="python" />)
    expect(screen.getByText('python')).toBeInTheDocument()
  })

  it('omits language label when not provided', () => {
    const { container } = render(<CodeBlock code="x = 1" />)
    expect(container.querySelector('.code-block__lang')).not.toBeInTheDocument()
  })

  it('copy button has accessible label', () => {
    render(<CodeBlock code="hello" />)
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument()
  })

  it('copy button label changes to Copied after click', async () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    })
    render(<CodeBlock code="hello" />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    })
  })
})
