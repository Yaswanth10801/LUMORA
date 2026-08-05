/**
 * Writes the `package.json` marker that tells Node how to read each half of the
 * dual build.
 *
 * ⚠️ Without these files, both trees inherit `"type": "module"` from the package
 * root and `dist/cjs/index.js` — a file full of `require()` and
 * `exports.foo = …` — is loaded as ESM. The failure is `ReferenceError: require
 * is not defined in ES module scope`, at import time, in `apps/api`, and nothing
 * about it points back here. Two four-line files are cheaper than that.
 *
 * `tsc` cannot emit these itself; there is no compiler option for it. This runs
 * as the third command of `pnpm --filter @lumora/types build`.
 */

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const distDir = join(dirname(dirname(fileURLToPath(import.meta.url))), 'dist')

/** @type {Record<string, 'module' | 'commonjs'>} */
const markers = { esm: 'module', cjs: 'commonjs' }

for (const [directory, type] of Object.entries(markers)) {
  writeFileSync(join(distDir, directory, 'package.json'), `${JSON.stringify({ type }, null, 2)}\n`)
}
