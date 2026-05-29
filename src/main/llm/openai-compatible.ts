import type { LlmConfig } from '../../shared/types'
import { normalizeChineseTranscript } from '../../shared/transcript-utils'
import type { LLMProvider } from './provider'
import {
  BRIEF_SYSTEM_PROMPT,
  MINUTES_SYSTEM_PROMPT,
  POLISH_TRANSCRIPT_PROMPT,
  buildUserMessage
} from './prompts'

/**
 * 将 API 错误转为易懂中文
 * @param status - HTTP 状态码
 * @param body - 响应正文
 */
function formatLlmError(status: number, body: string): string {
  let message = body
  try {
    const json = JSON.parse(body) as { error?: { message?: string } }
    message = json.error?.message ?? body
  } catch {
    /* 非 JSON 则沿用原文 */
  }

  if (status === 402 || /insufficient balance/i.test(message)) {
    return (
      '硅基流动账户余额不足。\n' +
      '请登录 cloud.siliconflow.cn 充值后重试。'
    )
  }
  if (status === 401) {
    return 'API Key 无效或未填写。请在硅基流动控制台检查密钥是否正确。'
  }
  if (status === 429) {
    return '请求过于频繁或额度用尽，请稍后再试或检查账户配额。'
  }

  return `大模型请求失败 (${status}): ${message.slice(0, 180)}`
}

/** OpenAI 兼容 API 大模型实现（硅基流动 + DeepSeek） */
export class OpenAICompatibleProvider implements LLMProvider {
  constructor(private readonly config: LlmConfig) {}

  /**
   * @inheritdoc
   */
  async summarize(transcript: string, mode: 'brief' | 'minutes'): Promise<string> {
    if (!this.config.apiKey?.trim()) {
      throw new Error('请先在设置中配置硅基流动 API Key')
    }
    if (!transcript?.trim()) {
      throw new Error('转写内容为空，无法生成')
    }

    const baseUrl = this.config.baseUrl.replace(/\/$/, '')
    const systemPrompt = mode === 'brief' ? BRIEF_SYSTEM_PROMPT : MINUTES_SYSTEM_PROMPT
    const model = this.config.model?.trim() || ''
    if (!model) {
      throw new Error('请在设置中填写大模型名称')
    }

    const cleaned = normalizeChineseTranscript(transcript)

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey.trim()}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: buildUserMessage(cleaned) }
        ],
        temperature: 0.3
      })
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(formatLlmError(response.status, errText))
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) {
      throw new Error('大模型返回内容为空')
    }
    return content
  }

  /**
   * 用 LLM 整理口语化转写（纠错、标点、英文）
   * @param transcript - 原始转写
   */
  async polishTranscript(transcript: string): Promise<string> {
    return this.chat(POLISH_TRANSCRIPT_PROMPT, buildUserMessage(transcript), 0.2)
  }

  /**
   * @param system - 系统提示
   * @param user - 用户内容
   * @param temperature - 温度
   */
  private async chat(system: string, user: string, temperature: number): Promise<string> {
    if (!this.config.apiKey?.trim()) {
      throw new Error('请先在设置中配置硅基流动 API Key')
    }
    if (!user?.trim()) {
      throw new Error('内容为空')
    }

    const baseUrl = this.config.baseUrl.replace(/\/$/, '')
    const model = this.config.model?.trim() || ''
    if (!model) throw new Error('请在设置中填写大模型名称')

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey.trim()}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        temperature
      })
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(formatLlmError(response.status, errText))
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) throw new Error('大模型返回内容为空')
    return content
  }
}
