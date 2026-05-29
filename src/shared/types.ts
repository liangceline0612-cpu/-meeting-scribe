/** 转写片段 */
export interface TranscriptChunk {
  text: string
  isFinal: boolean
  offset?: number
}

/** 阿里云 DashScope Fun-ASR 实时转写 */
export interface DashScopeSttConfig {
  provider: 'dashscope'
  apiKey: string
  /** 如 fun-asr-realtime */
  model: string
  /** 中国内地 cn；国际 intl */
  region: 'cn' | 'intl'
  /** 语义断句，适合会议网课 */
  semanticPunctuation: boolean
  /** 留空自动识别；可填 zh / en */
  languageHint: string
}

/** 语音转写配置（仅阿里云） */
export type SttConfig = DashScopeSttConfig

/** 网页版浏览器内 Vosk（桌面端不使用） */
export interface LocalWhisperSttConfig {
  provider: 'local-whisper'
  language: string
  modelSize: 'tiny' | 'small' | 'bilingual'
}

/** 大模型配置 */
export interface LlmConfig {
  baseUrl: string
  apiKey: string
  model: string
}

/** 界面主题 */
export type ThemeMode = 'light' | 'dark'

/** 应用配置 */
export interface AppConfig {
  stt: SttConfig
  llm: LlmConfig
  /** 浅色 / 深色界面 */
  theme: ThemeMode
}

/** 会话记录 */
export interface SessionRecord {
  id: string
  title: string
  startedAt: string
  endedAt?: string
  transcript: string
  segments: Array<{ text: string; isFinal: boolean; at: string }>
  summary?: string
  minutes?: string
}

/** 录制状态 */
export type RecordStatus = 'idle' | 'capturing' | 'stopping' | 'error'
