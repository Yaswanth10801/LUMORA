import type { Preview } from '@storybook/react-vite'
import { themes } from 'storybook/theming'
import { withThemeByClassName } from '@storybook/addon-themes'
import '../src/styles.css'
import './storybook.css'

const preview: Preview = {
  parameters: {
    backgrounds: { disable: true },
    a11y: { test: 'error' },
    docs: { theme: themes.dark },
  },
  decorators: [
    withThemeByClassName({
      themes: { light: 'theme-light', dark: 'theme-dark' },
      defaultTheme: 'dark',
    }),
  ],
}

export default preview
