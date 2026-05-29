/** @type {import('tailwindcss').Config} */

export default {

  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{js,ts,jsx,tsx}'],

  theme: {

    extend: {

      colors: {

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

        sans: [

          '"PingFang SC"',

          '"Microsoft YaHei"',

          'system-ui',

          '-apple-system',

          'sans-serif'

        ]

      },

      letterSpacing: {

        brand: '0.02em'

      }

    }

  },

  plugins: []

}

