import type { SttConfig, TranscriptChunk } from '../../shared/types'

export type { SttConfig }

/** 转写服务提供者接口 */
export interface TranscriptionProvider {
  /**
   * 启动连续识别
   * @param config - STT 配置
   * @param onChunk - 识别结果回调
   */
  start(config: SttConfig, onChunk: (chunk: TranscriptChunk) => void): Promise<void>

  /**
   * 推送 PCM 音频数据
   * @param pcm - 16kHz 单声道 PCM16 Buffer
   */
  pushAudio(pcm: Buffer): void

  /** 停止识别 */
  stop(): Promise<void>
}
