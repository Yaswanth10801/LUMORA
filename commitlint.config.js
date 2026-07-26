/**
 * Conventional Commits — planner.md Part 0.5.
 * Allowed types are exactly the ones listed there.
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'refactor', 'test', 'docs', 'chore', 'perf', 'build', 'ci', 'wip'],
    ],
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
  },
}
