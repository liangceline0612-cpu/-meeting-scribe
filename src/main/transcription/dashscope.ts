import WebSocket from 'ws'
import { v4 as uuidv4 } from 'uuid'
import type { DashScopeSttConfig, TranscriptChunk } from '../../shared/types'
import type { TranscriptionProvider } from './provider'

const WS_CN = 'wss://dashscope.aliyuncs.com/api-ws/v1/inference/'
const WS_INTL = 'wss://dashscope-intl.aliyuncs.com/api-ws/v1/inference/'

type WsMessage = {
  header?: {
    event?: string
    error_message?: string
  }
  payload?: {
    output?: {
      sentence?: {
        text?: string
        sentence_end?: boolean
      }
    }
  }
}

/**
 * 阿里云百炼 Fun-ASR 实时转写（SenseVoice 同体系，云端）
 */
export class DashScopeTranscriptionProvider implements TranscriptionProvider {
  private ws: WebSocket | null = null
  private taskId = ''
  private taskStarted = false
  private audioQueue: Buffer[] = []
  private onChunk: ((chunk: TranscriptChunk) => void) | null = null
  private config: DashScopeSttConfig | null = null

  /**
   * @inheritdoc
   */
  async start(config: DashScopeSttConfig, onChunk: (chunk: TranscriptChunk) => void): Promise<void> {
    if (!config.apiKey?.trim()) {
      throw new Error('请先在设置中填写阿里云 DashScope API Key')
    }

    this.config = config
    this.onChunk = onChunk
    this.taskId = uuidv4().replace(/-/g, '').slice(0, 32)
    this.taskStarted = false
    this.audioQueue = []

    const url = config.region === 'intl' ? WS_INTL : WS_CN

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url, {
        headers: { Authorization: `bearer ${config.apiKey.trim()}` }
      })
      this.ws = ws

      const connectTimeout = setTimeout(() => {
        reject(new Error('连接 DashScope 超时，请检查网络与 API Key'))
        ws.close()
      }, 30_000)

      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            header: {
              action: 'run-task',
              task_id: this.taskId,
              streaming: 'duplex'
            },
            payload: {
              task_group: 'audio',
              task: 'asr',
              function: 'recognition',
              model: config.model || 'fun-asr-realtime',
              parameters: {
                format: 'pcm',
                sample_rate: 16000,
                semantic_punctuation_enabled: config.semanticPunctuation ?? true,
                ...(config.languageHint?.trim()
                  ? { language_hints: [config.languageHint.trim()] }
                  : {})
              },
              input: {}
            }
          })
        )
      })

      ws.on('message', (data) => {
        let message: WsMessage
        try {
          message = JSON.parse(data.toString()) as WsMessage
        } catch {
          return
        }

        const event = message.header?.event
        if (event === 'task-started') {
          clearTimeout(connectTimeout)
          this.taskStarted = true
          for (const buf of this.audioQueue) {
            ws.send(buf)
          }
          this.audioQueue = []
          resolve()
          return
        }

        if (event === 'result-generated') {
          const sentence = message.payload?.output?.sentence
          const text = sentence?.text?.trim()
          if (text) {
            this.onChunk?.({
              text,
              isFinal: sentence?.sentence_end === true
            })
          }
          return
        }

        if (event === 'task-failed') {
          clearTimeout(connectTimeout)
          const msg = message.header?.error_message ?? 'DashScope 转写任务失败'
          if (!this.taskStarted) reject(new Error(msg))
          else console.error('[DashScope STT]', msg)
          return
        }

        if (event === 'task-finished') {
          /* 正常结束 */
        }
      })

      ws.on('error', (err) => {
        clearTimeout(connectTimeout)
        if (!this.taskStarted) {
          reject(err instanceof Error ? err : new Error(String(err)))
        }
      })

      ws.on('close', () => {
        clearTimeout(connectTimeout)
        if (!this.taskStarted) {
          reject(new Error('DashScope 连接已关闭，请检查 API Key 与账户余额'))
        }
      })
    })
  }

  /**
   * @inheritdoc
   */
  pushAudio(pcm: Buffer): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    if (!this.taskStarted) {
      this.audioQueue.push(pcm)
      return
    }
    this.ws.send(pcm)
  }

  /**
   * @inheritdoc
   */
  async stop(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.taskStarted) {
      this.ws.send(
        JSON.stringify({
          header: {
            action: 'finish-task',
            task_id: this.taskId,
            streaming: 'duplex'
          },
          payload: { input: {} }
        })
      )
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 2000)
        this.ws?.once('close', () => {
          clearTimeout(timer)
          resolve()
        })
      })
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.taskStarted = false
    this.audioQueue = []
    this.onChunk = null
    this.config = null
  }
}
