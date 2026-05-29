import { BrowserWindow } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import type { SessionRecord, TranscriptChunk } from '../../shared/types'
import { getConfig } from '../store/config-store'
import { saveSession } from '../store/session-store'
import { createTranscriptionProvider } from '../transcription/factory'
import type { TranscriptionProvider } from '../transcription/provider'

type TranscriptCallback = (chunk: TranscriptChunk) => void
type StatusCallback = (status: string, message?: string) => void

/** 录制与转写协调服务 */
export class RecordingService {
  private stt: TranscriptionProvider | null = null
  private session: SessionRecord | null = null
  private partialText = ''
  private onTranscript: TranscriptCallback | null = null
  private onStatus: StatusCallback | null = null
  private mainWindow: BrowserWindow | null = null

  /**
   * 绑定主窗口用于状态推送
   * @param win - 主窗口
   */
  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  /**
   * 注册转写回调
   * @param cb - 转写片段回调
   */
  setTranscriptCallback(cb: TranscriptCallback): void {
    this.onTranscript = cb
  }

  /**
   * 注册状态回调
   * @param cb - 状态回调
   */
  setStatusCallback(cb: StatusCallback): void {
    this.onStatus = cb
  }

  /**
   * 开始新会话与转写
   */
  async start(): Promise<SessionRecord> {
    const config = getConfig()
    if (!config.stt.apiKey?.trim()) {
      throw new Error('请先在设置中填写阿里云 DashScope API Key')
    }

    this.session = {
      id: uuidv4(),
      title: `听课笔记 ${new Date().toLocaleString('zh-CN')}`,
      startedAt: new Date().toISOString(),
      transcript: '',
      segments: []
    }
    this.partialText = ''

    this.stt = createTranscriptionProvider()
    await this.stt.start(config.stt, (chunk) => this.handleChunk(chunk))
    this.onStatus?.('capturing')
    saveSession(this.session)
    return this.session
  }

  /**
   * 处理识别片段
   * @param chunk - 转写片段
   */
  private handleChunk(chunk: TranscriptChunk): void {
    if (!this.session) return

    if (chunk.isFinal) {
      const line = chunk.text.trim()
      if (line && !line.startsWith('正在') && !line.startsWith('本地转写已就绪')) {
        this.session.transcript += (this.session.transcript ? '\n' : '') + line
        this.session.segments.push({
          text: line,
          isFinal: true,
          at: new Date().toISOString()
        })
        saveSession(this.session)
      }
      this.partialText = ''
    } else {
      this.partialText = chunk.text
    }

    this.onTranscript?.(chunk)
    this.mainWindow?.webContents.send('transcript-chunk', {
      ...chunk,
      fullTranscript: this.session.transcript,
      partial: this.partialText
    })
  }

  /**
   * 接收渲染进程推送的 PCM 数据
   * @param buffer - PCM16 16kHz mono
   */
  pushAudio(buffer: Buffer): void {
    this.stt?.pushAudio(buffer)
  }

  /**
   * 停止录制
   */
  async stop(): Promise<SessionRecord | null> {
    this.onStatus?.('stopping')
    if (this.stt) {
      await this.stt.stop()
      this.stt = null
    }
    if (this.session) {
      this.session.endedAt = new Date().toISOString()
      saveSession(this.session)
    }
    const result = this.session
    this.session = null
    this.partialText = ''
    this.onStatus?.('idle')
    return result
  }

  /** 当前是否在录制 */
  isRecording(): boolean {
    return this.session !== null
  }

  /** 获取当前会话 */
  getCurrentSession(): SessionRecord | null {
    return this.session
  }

  /**
   * 追加本地转写文本（渲染进程 Vosk）
   * @param text - 识别出的句子
   */
  appendLocalTranscript(text: string): void {
    this.handleChunk({ text, isFinal: true })
  }

  /**
   * 放弃当前空会话（启动失败时）
   */
  discardCurrentSession(): void {
    this.session = null
    this.partialText = ''
    this.onStatus?.('idle')
  }
}

export const recordingService = new RecordingService()
