import { v4 as uuidv4 } from 'uuid'
import type { AppConfig, SessionRecord, TranscriptChunk } from '@shared/types'
import { punctuateFinalSegment } from '@shared/transcript-utils'
import { BrowserDashScopeStt } from '../lib/dashscope-stt'
import * as llm from '../lib/llm'
import * as storage from '../lib/storage'

type TranscriptListener = (payload: {
  chunk: TranscriptChunk
  fullTranscript: string
  partial: string
}) => void

/** 网页版 API（替代 Electron preload） */
export class WebApiClient {
  private currentSession: SessionRecord | null = null
  private partial = ''
  private transcriptListeners = new Set<TranscriptListener>()

  /**
   * 订阅转写更新
   * @param cb - 回调
   */
  onTranscriptChunk(cb: TranscriptListener): () => void {
    this.transcriptListeners.add(cb)
    return () => this.transcriptListeners.delete(cb)
  }

  private emitTranscript(chunk: TranscriptChunk): void {
    const full = this.currentSession?.transcript ?? ''
    const payload = { chunk, fullTranscript: full, partial: this.partial }
    this.transcriptListeners.forEach((cb) => cb(payload))
  }

  async getConfig(): Promise<AppConfig> {
    return storage.getConfig()
  }

  async saveConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
    return storage.saveConfig(patch)
  }

  /** 清除本机已保存的 API Key */
  async clearApiKeys(): Promise<AppConfig> {
    return storage.clearStoredApiKeys()
  }

  async getSessions(): Promise<SessionRecord[]> {
    return storage.listSessions()
  }

  async getSession(id: string): Promise<SessionRecord | null> {
    return storage.getSession(id)
  }

  async deleteSession(id: string): Promise<void> {
    await storage.deleteSession(id)
    if (this.currentSession?.id === id) this.currentSession = null
  }

  async exportSession(id: string): Promise<string> {
    const s = await storage.getSession(id)
    if (!s) throw new Error('会话不存在')
    return storage.exportSessionMarkdown(s)
  }

  /**
   * 创建新录制会话
   */
  async startRecording(): Promise<{ success: boolean; session?: SessionRecord; error?: string }> {
    try {
      const session: SessionRecord = {
        id: uuidv4(),
        title: `听课笔记 ${new Date().toLocaleString('zh-CN')}`,
        startedAt: new Date().toISOString(),
        transcript: '',
        segments: []
      }
      this.currentSession = session
      this.partial = ''
      return { success: true, session }
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) }
    }
  }

  async discardCurrentSession(): Promise<void> {
    this.currentSession = null
    this.partial = ''
  }

  /**
   * 追加 final 转写
   * @param text - 文本
   */
  async appendTranscript(text: string): Promise<SessionRecord | null> {
    if (!this.currentSession) return null
    const line = punctuateFinalSegment(text)
    if (!line) return this.currentSession
    this.currentSession = {
      ...this.currentSession,
      transcript:
        this.currentSession.transcript + (this.currentSession.transcript ? '\n' : '') + line,
      segments: [
        ...this.currentSession.segments,
        { text: line, isFinal: true, at: new Date().toISOString() }
      ]
    }
    this.partial = ''
    this.emitTranscript({ text: line, isFinal: true })
    return this.currentSession
  }

  setPartial(text: string): void {
    this.partial = text
    this.emitTranscript({ text, isFinal: false })
  }

  async stopRecording(): Promise<{ success: boolean; session?: SessionRecord; error?: string }> {
    if (!this.currentSession) return { success: false, error: '无活动会话' }
    this.currentSession = {
      ...this.currentSession,
      endedAt: new Date().toISOString()
    }
    await storage.putSession(this.currentSession)
    const session = this.currentSession
    this.currentSession = null
    this.partial = ''
    return { success: true, session }
  }

  async summarize(id: string, mode: 'brief' | 'minutes'): Promise<SessionRecord> {
    const session = await storage.getSession(id)
    if (!session) throw new Error('会话不存在')
    const config = storage.getConfig()
    const content = await llm.summarizeTranscript(config.llm, session.transcript, mode)
    const updated = {
      ...session,
      ...(mode === 'brief' ? { summary: content } : { minutes: content })
    }
    await storage.putSession(updated)
    return updated
  }

  async polishTranscript(id: string): Promise<SessionRecord> {
    const session = await storage.getSession(id)
    if (!session) throw new Error('会话不存在')
    const config = storage.getConfig()
    const polished = await llm.polishTranscript(config.llm, session.transcript)
    const updated = { ...session, transcript: polished }
    await storage.putSession(updated)
    return updated
  }

  async testLlm(): Promise<{ message: string }> {
    const config = storage.getConfig()
    const msg = await llm.testLlm(config.llm)
    return { message: msg }
  }

  async testStt(): Promise<{ message: string }> {
    const config = storage.getConfig()
    const stt = new BrowserDashScopeStt()
    await stt.start(config.stt, () => {}, () => {})
    const silence = new ArrayBuffer(3200)
    stt.processPcm(silence)
    stt.processPcm(silence)
    await new Promise((r) => setTimeout(r, 1500))
    stt.stop()
    return { message: 'DashScope Fun-ASR 连接成功（静音测试无文字属正常）' }
  }
}

export const api = new WebApiClient()

declare global {
  interface Window {
    api: WebApiClient
  }
}
