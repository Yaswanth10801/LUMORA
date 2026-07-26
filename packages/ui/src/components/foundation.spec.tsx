/**
 * Foundation tests — ThemeProvider behaviour and token integrity.
 */

import { render, screen, act } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'

import { ELEVATION, nestedRadius } from '../tokens/elevation'
import { MOTION, staggerDelay, STAGGER_MAX_ITEMS, STAGGER_MS } from '../tokens/motion'
import { SPACE } from '../tokens/spacing'

import { ThemeProvider, useTheme, themeInitScript } from './ThemeProvider'

function ThemeProbe() {
  const { mode, resolved, setMode } = useTheme()
  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <span data-testid="resolved">{resolved}</span>
      <button
        onClick={() => {
          setMode('dark')
        }}
      >
        go dark
      </button>
      <button
        onClick={() => {
          setMode('light')
        }}
      >
        go light
      </button>
    </div>
  )
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('defaults to system mode', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
    expect(screen.getByTestId('mode').textContent).toBe('system')
  })

  it('applies data-theme to <html> when the mode changes', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
    act(() => {
      screen.getByText('go dark').click()
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    act(() => {
      screen.getByText('go light').click()
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('persists the choice to localStorage', () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
    act(() => {
      screen.getByText('go dark').click()
    })
    expect(window.localStorage.getItem('lumora-theme')).toBe('dark')
  })

  it('restores the stored choice on mount', () => {
    window.localStorage.setItem('lumora-theme', 'dark')
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
    expect(screen.getByTestId('mode').textContent).toBe('dark')
    expect(screen.getByTestId('resolved').textContent).toBe('dark')
  })

  it('throws when useTheme is used outside the provider', () => {
    expect(() => render(<ThemeProbe />)).toThrow(/inside <ThemeProvider>/)
  })

  it('exports a pre-paint init script that sets data-theme', () => {
    // The script must be self-contained and reference the same storage key.
    expect(themeInitScript).toContain('lumora-theme')
    expect(themeInitScript).toContain('data-theme')
    // Must be a syntactically valid, self-invoking statement: it runs in a
    // bare <head> with no bundler. Validate shape rather than eval-ing.
    expect(themeInitScript).toMatch(/^\(function\(\)\{.*\}\)\(\);$/)
    expect(themeInitScript).toContain('try{')
    expect(themeInitScript).toContain('catch(e){')
  })
})

describe('elevation ladder', () => {
  it('has exactly six rungs at levels 0-5', () => {
    const levels = Object.values(ELEVATION).map((e) => e.level)
    expect(levels).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('content surfaces are solid, never glass (Law 1)', () => {
    expect(ELEVATION.content.className).toBe('solid')
    expect(ELEVATION.sunken.className).not.toContain('glass')
  })

  it('nestedRadius follows outer minus padding and never goes negative', () => {
    expect(nestedRadius(14, 8)).toBe(6)
    expect(nestedRadius(14, 16)).toBe(0)
  })
})

describe('motion tokens', () => {
  it('all durations are within the 80-320ms premium band', () => {
    for (const { duration } of Object.values(MOTION)) {
      expect(duration).toBeGreaterThanOrEqual(80)
      expect(duration).toBeLessThanOrEqual(320)
    }
  })

  it('stagger caps at STAGGER_MAX_ITEMS', () => {
    const cap = ((STAGGER_MAX_ITEMS - 1) * STAGGER_MS) / 1000
    expect(staggerDelay(0)).toBe(0)
    expect(staggerDelay(7)).toBeCloseTo(cap)
    expect(staggerDelay(100)).toBeCloseTo(cap) // beyond the cap: clamped
  })
})

describe('spacing grid', () => {
  it('every value sits on the 4px grid', () => {
    for (const v of Object.values(SPACE)) {
      const px = v === '0' ? 0 : Number(v.replace('px', ''))
      expect(px % 4).toBe(0)
    }
  })
})
