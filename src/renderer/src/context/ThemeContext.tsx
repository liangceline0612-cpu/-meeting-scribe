import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import type { ThemeMode } from '../../../shared/types'
import { applyTheme, readCachedTheme } from '../lib/theme'

interface ThemeContextValue {
  theme: ThemeMode
  /** 在浅色 / 深色之间切换 */
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/**
 * 主题上下文：同步配置与 DOM data-theme
 */
export function ThemeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [theme, setThemeState] = useState<ThemeMode>(() => readCachedTheme() ?? 'dark')

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    void window.api.getConfig().then((config) => {
      setThemeState(config.theme)
    })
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
 * 读取当前主题与切换方法
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme 须在 ThemeProvider 内使用')
  }
  return ctx
}
