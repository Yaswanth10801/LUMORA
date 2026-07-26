// Lints this package's own config files.
// The explicit annotation avoids TS2742 — the inferred type of eslint's config
// helpers is not portable across pnpm's nested node_modules layout.

import js from '@eslint/js'

/** @type {import('eslint').Linter.Config[]} */
const config = [
  { ignores: ['node_modules/**', '.turbo/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
  },
]

export default config
