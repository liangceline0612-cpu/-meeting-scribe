import Store from 'electron-store'
import type { AppConfig, SttConfig, ThemeMode } from '../../shared/types'

const defaults: AppConfig = {
  stt: {
    provider: 'dashscope',
    apiKey: '',
    model: 'fun-asr-realtime',
    region: 'cn',
    semanticPunctuation: true,
    languageHint: ''
  },
  llm: {
    baseUrl: 'https://api.siliconflow.cn/v1',
    apiKey: '',
    model: 'deepseek-ai/DeepSeek-V3'
  },
  theme: 'dark'
}

/** 加密存储应用配置 */
const store = new Store<AppConfig>({
  name: 'config',
  defaults,
  encryptionKey: 'meeting-scribe-local-key'
})

/**
 * 将旧版配置迁移为阿里云 DashScope
 * @param stt - 原始 stt 配置
 */
function normalizeStt(stt: SttConfig | Record<string, unknown>): SttConfig {
  if (stt && typeof stt === 'object' && (stt as SttConfig).provider === 'dashscope') {
    return { ...defaults.stt, ...stt } as SttConfig
  }
  const legacy = stt as { apiKey?: string }
  if (legacy.apiKey?.trim()) {
    return { ...defaults.stt, apiKey: legacy.apiKey }
  }
  return defaults.stt
}

/**
 * 读取应用配置
 */
/**
 * @param value - 原始主题字段
 */
function normalizeTheme(value: unknown): ThemeMode {
  return value === 'light' ? 'light' : 'dark'
}

export function getConfig(): AppConfig {
  const raw = store.store
  return {
    ...raw,
    stt: normalizeStt(raw.stt as SttConfig | Record<string, unknown>),
    theme: normalizeTheme(raw.theme)
  }
}

/**
 * 保存应用配置
 * @param config - 部分或完整配置
 */
export function saveConfig(config: Partial<AppConfig>): AppConfig {
  if (config.stt) {
    store.set('stt', { ...getConfig().stt, ...config.stt })
  }
  if (config.llm) {
    store.set('llm', { ...store.get('llm'), ...config.llm })
  }
  if (config.theme !== undefined) {
    store.set('theme', config.theme)
  }
  return getConfig()
}
