import type { ThemeMode } from '@shared/types'

const CACHE_KEY = 'meeting-scribe-theme'

/**
 * 从本地缓存读取主题
 */
export function readCachedTheme(): ThemeMode | null {
  const v = localStorage.getItem(CACHE_KEY)
  return v === 'light' || v === 'dark' ? v : null
}

/**
 * 应用主题到 document
 * @param theme - 浅色或深色
 */
export function applyTheme(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme
  localStorage.setItem(CACHE_KEY, theme)
}
