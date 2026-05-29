import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import type { ThemeMode } from '@shared/types'
import { applyTheme, readCachedTheme } from '../lib/theme'

interface ThemeContextValue {
  theme: ThemeMode
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/**
 * 主题上下文
 */
export function ThemeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [theme, setThemeState] = useState<ThemeMode>(() => readCachedTheme() ?? 'light')

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    void window.api.getConfig().then((config) => setThemeState(config.theme))
  }, [])

  const persistTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    applyTheme(next)
    void window.api.saveConfig({ theme: next })
  }, [])

  const toggleTheme = useCallback(() => {
    persistTheme(theme === 'dark' ? 'light' : 'dark')
  }, [theme, persistTheme])

  const setTheme = useCallback(
    (next: ThemeMode) => {
      if (next !== theme) persistTheme(next)
    },
    [theme, persistTheme]
  )

  const value = useMemo(
    () => ({ theme, toggleTheme, setTheme }),
    [theme, toggleTheme, setTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/**
 * 读取主题
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme 须在 ThemeProvider 内使用')
  return ctx
}
