import type { LlmConfig } from '@shared/types'
import { normalizeChineseTranscript } from '@shared/transcript-utils'
import { buildLlmHeaders, getChatCompletionsUrl } from './api-url'

/** 摘要模式系统提示 */
const BRIEF_SYSTEM_PROMPT = `你是一位专业的会议记录助手。输入来自自动语音识别，可能有错字、漏字、无标点或语序混乱。
请先在心里整理通顺的中文，再生成摘要。
要求：
- 用 3-5 条要点概括核心内容
- 使用 Markdown 无序列表
- 若原文噪声大或难以辨认，在开头用一句说明
- 只输出摘要，不要重复整段原文`

/** 会议纪要模式系统提示 */
const MINUTES_SYSTEM_PROMPT = `你是一位专业的会议记录助手。输入来自自动语音识别，可能有错字、漏字、无标点或语序混乱；请先整理理解再写纪要。
要求按以下 Markdown 结构输出：
## 会议主题
（推断或概括）

## 参会要点
（关键讨论点）

## 决策事项
（如有，否则写「无明确决策」）

## 待办事项
（任务、负责人如可推断、截止时间如可推断）

## 时间线/关键节点
（按讨论顺序简要列出）

若文本含糊或含杂音，在文首用一两句说明。只输出纪要内容。`

/** 整理口语转写 */
const POLISH_TRANSCRIPT_PROMPT = `你是中文转写整理助手。输入来自语音识别，常有同音错字（如「自己」应为「字节」）、无标点、中英混杂。
请输出整理后的正文，要求：
- 根据上下文修正明显错字，但不要编造原文没有的信息
- 添加正确的中文标点，分段合理
- 保留英文单词、产品名、技术术语的英文写法
- 只输出整理后的正文，不要解释`

/**
 * @param transcript - 转写全文
 */
function buildUserMessage(transcript: string): string {
  return `以下是需要整理的转写文本：\n\n${transcript}`
}

/**
 * @param status - HTTP 状态
 * @param body - 响应体
 */
function formatLlmError(status: number, body: string): string {
  let message = body
  try {
    const json = JSON.parse(body) as { error?: { message?: string } }
    message = json.error?.message ?? body
  } catch {
    /* ignore */
  }
  if (status === 402) return '硅基流动账户余额不足，请充值后重试'
  if (status === 401) return 'API Key 无效，请检查硅基流动密钥'
  return `大模型请求失败 (${status}): ${message.slice(0, 180)}`
}

/**
 * 调用 chat/completions（硅基流动 + DeepSeek）
 * @param config - 配置
 * @param system - 系统提示
 * @param user - 用户内容
 * @param temperature - 温度
 */
async function chat(
  config: LlmConfig,
  system: string,
  user: string,
  temperature: number
): Promise<string> {
  if (!config.apiKey?.trim()) {
    throw new Error('请配置硅基流动 API Key')
  }
  if (!user.trim()) throw new Error('内容为空')

  const model = config.model?.trim() || ''
  if (!model) throw new Error('请填写模型名称')

  const url = getChatCompletionsUrl(config)
  const headers = buildLlmHeaders(config)

  const response = await fetch(url, {
    method: 'POST',
    headers,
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
    throw new Error(formatLlmError(response.status, await response.text()))
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('大模型返回为空')
  return content
}

/**
 * 生成摘要或纪要
 * @param config - LLM 配置
 * @param transcript - 转写
 * @param mode - brief | minutes
 */
export async function summarizeTranscript(
  config: LlmConfig,
  transcript: string,
  mode: 'brief' | 'minutes'
): Promise<string> {
  const system = mode === 'brief' ? BRIEF_SYSTEM_PROMPT : MINUTES_SYSTEM_PROMPT
  return chat(config, system, buildUserMessage(normalizeChineseTranscript(transcript)), 0.3)
}

/**
 * 整理转写
 * @param config - LLM 配置
 * @param transcript - 原文
 */
export async function polishTranscript(config: LlmConfig, transcript: string): Promise<string> {
  return chat(config, POLISH_TRANSCRIPT_PROMPT, buildUserMessage(transcript), 0.2)
}

/**
 * 测试 LLM 连接
 * @param config - 配置
 */
export async function testLlm(config: LlmConfig): Promise<string> {
  const reply = await chat(config, '你是助手。', '请回复：连接成功', 0)
  return reply.slice(0, 80) || '连接成功'
}
