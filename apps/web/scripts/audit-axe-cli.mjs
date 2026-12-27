import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { JSDOM } from 'jsdom'
import axe from 'axe-core'

console.log('═══════════════════════════════════════════════════════════════')
console.log(' LUMORA V2 — ACCESSIBILITY (A11Y) AUTOMATED AUDIT SUITE        ')
console.log('═══════════════════════════════════════════════════════════════\n')

// 1. Audit index.html
console.log('── STEP 1: Document & Shell Audit (index.html) ──────────────────')
const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
const dom = new JSDOM(indexHtml, { runScripts: 'outside-only' })
dom.window.eval(axe.source)

const indexResults = await dom.window.axe.run(dom.window.document, {
  rules: {
    'color-contrast': { enabled: false },
  },
})

if (indexResults.violations.length === 0) {
  console.log('  ✓ index.html passed with 0 violations.\n')
} else {
  console.error(`  ✗ ${indexResults.violations.length} violations found on index.html:`)
  indexResults.violations.forEach((v) => {
    console.error(`    - [${v.impact}] ${v.id}: ${v.description}`)
  })
  console.log()
}

// 2. Run Token Contrast Suite
console.log('── STEP 2: Token Contrast Verification (WCAG AA/AAA) ────────────')
const repoRoot = join(process.cwd(), '../..')
const contrastRes = spawnSync('node', ['scripts/check-contrast.mjs'], {
  cwd: repoRoot,
  stdio: 'inherit',
  shell: true,
})

console.log('\n── STEP 3: React Component Axe Audit (JSDOM) ────────────────────')
const vitestRes = spawnSync('pnpm', ['test', 'src/a11y.spec.tsx'], {
  stdio: 'inherit',
  shell: true,
})

console.log('\n═══════════════════════════════════════════════════════════════')
if (vitestRes.status === 0 && indexResults.violations.length === 0 && contrastRes.status === 0) {
  console.log(' ✓ ALL ACCESSIBILITY CHECKS PASSED!')
} else {
  console.log(' ⚠ ACCESSIBILITY VIOLATIONS DETECTED — REMEDIATION NEEDED')
}
console.log('═══════════════════════════════════════════════════════════════')

process.exit(
  vitestRes.status || contrastRes.status || indexResults.violations.length ? 1 : 0,
)
