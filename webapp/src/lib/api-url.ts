import type { LlmConfig } from '@shared/types'

/**
 * 公网部署时走同源 API 代理
 */
function shouldUseHostedProxy(): boolean {
  if (import.meta.env.DEV) return false
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  return host !== 'localhost' && host !== '127.0.0.1' && !/^192\.168\./.test(host)
}

/**
 * 获取 chat/completions 请求地址
 * @param config - 大模型配置
 */
export function getChatCompletionsUrl(config: LlmConfig): string {
  if (import.meta.env.DEV) {
    return '/llm-proxy/chat/completions'
  }
  if (shouldUseHostedProxy()) {
    const prefix = import.meta.env.BASE_URL.replace(/\/$/, '')
    return `${prefix}/api/llm-proxy`
  }
  return `${config.baseUrl.replace(/\/$/, '')}/chat/completions`
}

/**
 * 构建 LLM 请求头
 * @param config - 大模型配置
 */
export function buildLlmHeaders(config: LlmConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`
  }
  if (import.meta.env.DEV || shouldUseHostedProxy()) {
    headers['X-LLM-Base-Url'] = config.baseUrl.trim().replace(/\/$/, '')
  }
  return headers
}
