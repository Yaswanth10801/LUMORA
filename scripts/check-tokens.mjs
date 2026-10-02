#!/usr/bin/env node
/**
 * ui:tokens — planner.md Part 12.3 Rule A, Part 12.9.
 *
 * Fails the build if a colour literal appears anywhere outside
 * packages/ui/src/tokens/palette.css. This is the gate that keeps the
 * palette swap a single-file change — the moment a component hardcodes
 * a hex, the Gemini swap breaks silently.
 *
 * Scans: packages/ui/src, packages/sdk/src, apps/web/src, apps/api/src
 * (API included: emails and PDFs will carry brand colours eventually,
 * and they must come from tokens too.)
 *
 * Detects: #hex (3/4/6/8), rgb()/rgba(), hsl()/hsla(), oklch()/oklab(),
 * and named-scale references like `indigo-500` in class strings.
 *
 * Allowed:
 *   - packages/ui/src/tokens/palette.css   (the one home)
 *   - `rgb(var(--...))`                     (token references, not literals)
 *   - lines carrying `token-allow` comment  (rare, justified exceptions)
 *   - test files (spec fixtures may need raw values)
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'

const ROOT = process.cwd()

const SCAN_DIRS = [
  'packages/ui/src',
  'packages/sdk/src',
  'apps/web/src',
  'apps/api/src',
]

const ALLOWED_FILES = new Set([
  'packages/ui/src/tokens/palette.css',
  'apps/api/src/infra/email/templates/palette.ts',
])

const EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.scss', '.html', '.svg'])

// Tailwind-style numbered scales that must not be referenced directly.
const SCALE_NAMES =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|brand|accent|success|warning|danger|info'

const PATTERNS = [
  { name: 'hex colour', re: /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g },
  // rgb(...) that does NOT start with var( — rgb(var(--x)/0.5) is the token idiom.
  { name: 'rgb/rgba literal', re: /\brgba?\(\s*(?!var\()[^)]*\)/g },
  { name: 'hsl/hsla literal', re: /\bhsla?\(\s*(?!var\()[^)]*\)/g },
  { name: 'oklch/oklab literal', re: /\boklch\(|\boklab\(/g },
  {
    name: 'numbered colour scale in class',
    re: new RegExp(`(?:^|[\\s'"\`])(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:${SCALE_NAMES})-\\d{2,3}\\b`, 'g'),
  },
]

/** Lines that are legitimately not colours. */
function isFalsePositive(line, match) {
  // CSS id/anchor references, not colours: url(#n), href="#...", filter refs
  if (/url\(['"]?#|href=['"]#|xlink:href=['"]#/.test(line)) return true
  // SVG filter id like %23n inside data URIs is already excluded by the hex regex,
  // but guard anchor-only hex like `#n` (needs ≥3 hex chars to match anyway).
  // Explicit opt-out with justification:
  if (line.includes('token-allow')) return true
  // Pure-black/white shadow ink inside the tokens directory is part of the
  // material system, colocated with the palette by design:
  return false
}

function* walk(dir) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const entry of entries) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '.turbo') continue
      yield* walk(full)
    } else if (EXTENSIONS.has(full.slice(full.lastIndexOf('.')))) {
      yield full
    }
  }
}

const violations = []

for (const dir of SCAN_DIRS) {
  for (const file of walk(join(ROOT, dir))) {
    const rel = relative(ROOT, file).replace(/\\/g, '/')
    if (ALLOWED_FILES.has(rel)) continue
    if (/\.(spec|test)\.(ts|tsx)$/.test(rel)) continue

    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => {
      for (const { name, re } of PATTERNS) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(line)) !== null) {
          if (isFalsePositive(line, m[0])) continue
          violations.push({ file: rel, line: i + 1, kind: name, snippet: m[0].trim() })
        }
      }
    })
  }
}

if (violations.length > 0) {
  console.error('✗ ui:tokens FAILED — colour literals outside palette.css\n')
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  [${v.kind}]  ${v.snippet}`)
  }
  console.error(
    `\n  ${violations.length} violation(s).` +
      '\n  Colours live ONLY in packages/ui/src/tokens/palette.css.' +
      '\n  Components use semantic tokens: rgb(var(--text-primary)), bg-brand-primary, …' +
      '\n  (planner.md Part 12.3 — this is what keeps the palette swap a 30-minute job.)',
  )
  process.exit(1)
}

console.log('✓ ui:tokens passed — no colour literals outside palette.css')
