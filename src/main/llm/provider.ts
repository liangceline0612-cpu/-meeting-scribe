import type { LlmConfig } from '../../shared/types'

/** 大模型提供者接口 */
export interface LLMProvider {
  /**
   * 生成摘要或纪要
   * @param transcript - 转写全文
   * @param mode - brief 摘要 / minutes 纪要
   */
  summarize(transcript: string, mode: 'brief' | 'minutes'): Promise<string>
}

export type { LlmConfig }
