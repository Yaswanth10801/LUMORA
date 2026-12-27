import config from '@lumora/config/eslint'
import reactHooks from 'eslint-plugin-react-hooks'

export default [
  { ignores: ['scripts/**'] },
  ...config,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
]
