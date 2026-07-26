#!/usr/bin/env node
/**
 * ui:contrast — planner.md Part 12.9 tooling table.
 *
 * Parses palette.css and semantic.css, resolves every semantic
 * text/background pairing in BOTH themes, computes WCAG contrast, and
 * fails the build on any pair below its requirement.
 *
 * This is what makes the Gemini palette swap safe: paste new scales
 * into palette.css, run this, and every broken pairing is named with
 * its actual ratio before a user ever sees it.
 *
 * Glass surfaces are checked against their EFFECTIVE background — the
 * glass tint composited at its opacity over the canvas — because that
 * is what the eye actually sees (Part 12.8 rule 1).
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

const ROOT = process.cwd()
const TOKENS = join(ROOT, 'packages/ui/src/tokens')

// ─── Parse CSS custom properties ────────────────────────────────
function parseVars(css) {
  /** @type {Record<string, Record<string, string>>} scope → name → value */
  const scopes = { root: {}, dark: {} }
  // Order matters: [data-theme='dark'] blocks after :root override.
  const blockRe = /(:root|\[data-theme='dark'\])\s*\{([^}]*)\}/g
  let m
  while ((m = blockRe.exec(css)) !== null) {
    const scope = m[1] === ':root' ? 'root' : 'dark'
    const body = m[2]
    const varRe = /--([\w-]+)\s*:\s*([^;]+);/g
    let v
    while ((v = varRe.exec(body)) !== null) {
      scopes[scope][v[1]] = v[2].trim()
    }
  }
  return scopes
}

const palette = parseVars(readFileSync(join(TOKENS, 'palette.css'), 'utf8'))
const semantic = parseVars(readFileSync(join(TOKENS, 'semantic.css'), 'utf8'))
const glass = parseVars(readFileSync(join(TOKENS, 'glass.css'), 'utf8'))

/** Resolve a token to [r,g,b] within a theme (dark falls back to root). */
function resolve(name, theme) {
  const pools = theme === 'dark' ? [semantic.dark, glass.dark, palette.dark, semantic.root, glass.root, palette.root] : [semantic.root, glass.root, palette.root]
  let value = null
  for (const pool of pools) {
    if (name in pool) {
      value = pool[name]
      break
    }
  }
  if (value == null) return null
  const ref = value.match(/^var\(--([\w-]+)\)$/)
  if (ref) return resolve(ref[1], theme)
  const rgb = value.match(/^(\d+)\s+(\d+)\s+(\d+)$/)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  const num = value.match(/^([\d.]+)$/)
  if (num) return Number(num[1]) // alphas etc.
  return null
}

// ─── WCAG math ──────────────────────────────────────────────────
function luminance([r, g, b]) {
  const f = (c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** Composite fg at alpha over bg. */
function composite(fg, alpha, bg) {
  return fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha)))
}

// ─── The pairings that must hold ────────────────────────────────
// [text token, background token, minimum ratio, note]
const CHECKS = [
  ['text-primary', 'bg-canvas', 4.5],
  ['text-primary', 'bg-surface', 4.5],
  ['text-primary', 'bg-elevated', 4.5],
  ['text-primary', 'bg-sunken', 4.5],
  ['text-secondary', 'bg-surface', 4.5],
  ['text-secondary', 'bg-canvas', 4.5],
  ['text-tertiary', 'bg-surface', 3.0, 'de-emphasised, large-ish usage'],
  ['text-brand', 'bg-surface', 4.5],
  ['text-on-brand', 'bg-brand-primary', 4.5],
  ['text-success', 'bg-success-subtle', 4.5],
  ['text-warning', 'bg-warning-subtle', 4.5],
  ['text-danger', 'bg-danger-subtle', 4.5],
  ['text-info', 'bg-info-subtle', 4.5],
  ['text-ai', 'bg-ai-subtle', 4.5],
  ['ring-focus', 'bg-canvas', 3.0, 'focus ring visibility'],
  ['ring-focus', 'bg-surface', 3.0, 'focus ring visibility'],
  ['border-default', 'bg-surface', 1.3, 'border perceptibility (advisory)'],
]

// Glass: text-primary over each glass level's EFFECTIVE background.
const GLASS_LEVELS = [
  ['glass-alpha-1', 'glass-1'],
  ['glass-alpha-2', 'glass-2'],
  ['glass-alpha-3', 'glass-3'],
  ['glass-alpha-4', 'glass-4'],
]

let failures = 0
let checked = 0

for (const theme of ['light', 'dark']) {
  const t = theme === 'dark' ? 'dark' : 'root'
  console.log(`\n── ${theme.toUpperCase()} ──`)

  for (const [fg, bg, min, note] of CHECKS) {
    const f = resolve(fg, t)
    const b = resolve(bg, t)
    if (!Array.isArray(f) || !Array.isArray(b)) {
      console.error(`  ?  ${fg} / ${bg} — token missing or unresolvable`)
      failures++
      continue
    }
    const ratio = contrast(f, b)
    checked++
    const ok = ratio >= min
    if (!ok) failures++
    console.log(
      `  ${ok ? '✓' : '✗'}  ${fg} on ${bg}: ${ratio.toFixed(2)}:1 (needs ${min})${note ? ` — ${note}` : ''}`,
    )
  }

  // Effective glass backgrounds: tint composited over canvas.
  const canvas = resolve('bg-canvas', t)
  const tint = resolve('glass-tint', t)
  const textPrimary = resolve('text-primary', t)
  for (const [alphaVar, label] of GLASS_LEVELS) {
    const alpha = resolve(alphaVar, t)
    if (!Array.isArray(canvas) || !Array.isArray(tint) || typeof alpha !== 'number') continue
    const effective = composite(tint, alpha, canvas)
    const ratio = contrast(textPrimary, effective)
    checked++
    // Worst case: the ambient behind glass can darken/lighten it further,
    // so demand the full 4.5 on the computed effective background.
    const ok = ratio >= 4.5
    if (!ok) failures++
    console.log(`  ${ok ? '✓' : '✗'}  text-primary on ${label} (effective): ${ratio.toFixed(2)}:1 (needs 4.5)`)
  }
}

console.log(`\n${checked} pairings checked.`)
if (failures > 0) {
  console.error(`✗ ui:contrast FAILED — ${failures} pairing(s) below minimum.`)
  console.error('  Fix by re-pointing SEMANTIC tokens to different palette steps')
  console.error('  (e.g. --text-brand: var(--brand-700)) — never by editing components.')
  process.exit(1)
}
console.log('✓ ui:contrast passed')
