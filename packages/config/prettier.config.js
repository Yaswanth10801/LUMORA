/**
 * Shared Prettier config — planner.md Part 0.3, Step 0.3.
 * 100 char width, single quotes, trailing commas, no semicolons.
 *
 * @type {import('prettier').Config}
 */
export default {
  printWidth: 100,
  singleQuote: true,
  semi: false,
  trailingComma: 'all',
  tabWidth: 2,
  useTabs: false,
  arrowParens: 'always',
  bracketSpacing: true,
  endOfLine: 'lf',
  overrides: [
    {
      files: '*.md',
      options: { printWidth: 100, proseWrap: 'preserve' },
    },
    {
      files: '*.json',
      options: { printWidth: 80 },
    },
  ],
}
