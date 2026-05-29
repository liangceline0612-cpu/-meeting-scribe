import type { LocalWhisperSttConfig } from '@shared/types'

const HF = 'https://hf-mirror.com/csukuangfj/vosk-models/resolve/main'

/** Vosk 模型 tar.gz 公网地址（供 vosk-browser 加载） */
const MODEL_TAR: Record<string, string> = {
  'cn-tiny': `${HF}/vosk-model-small-cn-0.22.tar.gz`,
  'cn-small': `${HF}/vosk-model-cn-0.22.tar.gz`,
  'en-tiny': `${HF}/vosk-model-small-en-us-0.15.tar.gz`
}

/**
 * 根据配置返回模型 ID → URL 映射
 * @param stt - 本地转写配置
 */
export function getModelUrlsForStt(stt: LocalWhisperSttConfig): Record<string, string> {
  if (stt.modelSize === 'bilingual') {
    return { 'cn-tiny': MODEL_TAR['cn-tiny'], 'en-tiny': MODEL_TAR['en-tiny'] }
  }
  if (stt.modelSize === 'small') {
    return { 'cn-small': MODEL_TAR['cn-small'] }
  }
  return { 'cn-tiny': MODEL_TAR['cn-tiny'] }
}
