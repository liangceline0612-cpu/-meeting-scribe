import type { ThemeMode } from '../../../shared/types'

const STORAGE_KEY = 'ai-kedaibiao-theme'

/**
 * 将主题应用到 document（含 color-scheme）
 * @param theme - 浅色或深色
 */
export function applyTheme(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    /* 存储不可用时忽略 */
  }
}

/**
 * 读取本地缓存的主题（用于首屏，避免闪烁）
 */
export function readCachedTheme(): ThemeMode | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

/**
 * 窗口背景色（与主题一致）
 * @param theme - 浅色或深色
 */
export function themeBackgroundColor(theme: ThemeMode): string {
  return theme === 'light' ? '#fafafa' : '#09090b'
}
