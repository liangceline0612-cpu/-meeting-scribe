import { DashScopeTranscriptionProvider } from './dashscope'
import type { TranscriptionProvider } from './provider'

/**
 * 创建阿里云转写 Provider
 */
export function createTranscriptionProvider(): TranscriptionProvider {
  return new DashScopeTranscriptionProvider()
}
