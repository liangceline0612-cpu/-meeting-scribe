/** @type {import('tailwindcss').Config} */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))

export default {
  content: [join(root, 'index.html'), join(root, 'src/**/*.{js,ts,jsx,tsx}')],
  theme: {
    extend: {
      colors: {
        page: 'rgb(var(--color-page) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--color-surface) / <alpha-value>)',
          raised: 'rgb(var(--color-surface-raised) / <alpha-value>)',
          border: 'rgb(var(--color-surface-border) / <alpha-value>)'
        },
        ink: {
          DEFAULT: 'rgb(var(--color-ink) / <alpha-value>)',
          secondary: 'rgb(var(--color-ink-secondary) / <alpha-value>)',
          muted: 'rgb(var(--color-ink-muted) / <alpha-value>)',
          faint: 'rgb(var(--color-ink-faint) / <alpha-value>)'
        },
        'on-primary': 'rgb(var(--color-on-primary) / <alpha-value>)'
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif']
      },
      letterSpacing: { brand: '0.02em' }
    }
  },
  plugins: [],
  /** 防止 Vite 构建时 purge 顶栏等仅出现在 App.tsx 的类 */
  safelist: [
    'web-header',
    'web-header__nav',
    'web-header__tab',
    'web-header__actions',
    'web-header__tagline',
    'bg-ink',
    'text-on-primary',
    'text-ink-muted'
  ]
}
