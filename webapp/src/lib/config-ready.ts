import type { AppConfig } from '@shared/types'

/**
 * 转写是否已配置
 * @param config - 应用配置
 */
export function isSttConfigured(config: AppConfig): boolean {
  return Boolean(config.stt.apiKey?.trim())
}

/**
 * 大模型是否已配置
 * @param config - 应用配置
 */
export function isLlmConfigured(config: AppConfig): boolean {
  return Boolean(config.llm.apiKey?.trim())
}

/**
 * 是否已完成网页版必需配置（转写 + 摘要）
 * @param config - 应用配置
 */
export function isWebConfigComplete(config: AppConfig): boolean {
  return isSttConfigured(config) && isLlmConfigured(config)
}

/**
 * 列出未填写的配置项
 * @param config - 应用配置
 */
export function listMissingKeys(config: AppConfig): string[] {
  const missing: string[] = []
  if (!isSttConfigured(config)) missing.push('阿里云 DashScope API Key')
  if (!isLlmConfigured(config)) missing.push('硅基流动 API Key')
  return missing
}
