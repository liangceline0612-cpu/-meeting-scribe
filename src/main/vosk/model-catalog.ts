import type { LocalWhisperSttConfig } from '../../shared/types'

/** 单个 Vosk 模型包描述 */
export interface VoskModelProfile {
  id: string
  zipFile: string
  tarGzFile: string
  extractFolder: string
  stagingFolder: string
  minZipBytes: number
  minTarBytes: number
  downloadUrls: string[]
  label: string
}

const HF = 'https://hf-mirror.com/csukuangfj/vosk-models/resolve/main'

/** 已支持的 Vosk 模型 */
export const VOSK_PROFILES: Record<string, VoskModelProfile> = {
  'cn-tiny': {
    id: 'cn-tiny',
    zipFile: 'vosk-model-small-cn-0.22.zip',
    tarGzFile: 'vosk-model-small-cn-0.22.tar.gz',
    extractFolder: 'vosk-model-small-cn-0.22',
    stagingFolder: '_vosk-staging-cn-tiny',
    minZipBytes: 40_000_000,
    minTarBytes: 30_000_000,
    downloadUrls: [
      `${HF}/vosk-model-small-cn-0.22.zip`,
      'https://alphacephei.com/vosk/models/vosk-model-small-cn-0.22.zip'
    ],
    label: '中文轻量（约 42MB）'
  },
  'cn-small': {
    id: 'cn-small',
    zipFile: 'vosk-model-cn-0.22.zip',
    tarGzFile: 'vosk-model-cn-0.22.tar.gz',
    extractFolder: 'vosk-model-cn-0.22',
    stagingFolder: '_vosk-staging-cn-small',
    minZipBytes: 1_100_000_000,
    minTarBytes: 900_000_000,
    downloadUrls: [
      `${HF}/vosk-model-cn-0.22.zip`,
      'https://alphacephei.com/vosk/models/vosk-model-cn-0.22.zip'
    ],
    label: '中文高精度（约 1.3GB）'
  },
  'en-tiny': {
    id: 'en-tiny',
    zipFile: 'vosk-model-small-en-us-0.15.zip',
    tarGzFile: 'vosk-model-small-en-us-0.15.tar.gz',
    extractFolder: 'vosk-model-small-en-us-0.15',
    stagingFolder: '_vosk-staging-en-tiny',
    minZipBytes: 35_000_000,
    minTarBytes: 28_000_000,
    downloadUrls: [
      `${HF}/vosk-model-small-en-us-0.15.zip`,
      'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip'
    ],
    label: '英文轻量（约 40MB）'
  }
}

/**
 * 根据设置解析要加载的模型列表
 * @param stt - 本地转写配置
 */
export function getProfilesForStt(stt: LocalWhisperSttConfig): VoskModelProfile[] {
  if (stt.modelSize === 'bilingual') {
    return [VOSK_PROFILES['cn-tiny'], VOSK_PROFILES['en-tiny']]
  }
  if (stt.modelSize === 'small') {
    return [VOSK_PROFILES['cn-small']]
  }
  return [VOSK_PROFILES['cn-tiny']]
}
