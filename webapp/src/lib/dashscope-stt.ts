import type { DashScopeSttConfig, TranscriptChunk } from '@shared/types'
import { getSttProxyWebSocketUrl } from './stt-proxy-url'

type ProxyMessage =
  | { type: 'ready' }
  | { type: 'chunk'; chunk: TranscriptChunk }
  | { type: 'error'; message: string }

/**
 * 浏览器端阿里云 Fun-ASR 实时转写（经服务端 WebSocket 代理）
 */
export class BrowserDashScopeStt {
  private ws: WebSocket | null = null
  private onChunk: ((chunk: TranscriptChunk) => void) | null = null

  /**
   * @param config - DashScope 配置
   * @param onChunk - 转写片段回调
   * @param onStatus - 状态提示
   */
  async start(
    config: DashScopeSttConfig,
    onChunk: (chunk: TranscriptChunk) => void,
    onStatus?: (msg: string) => void
  ): Promise<void> {
    if (!config.apiKey?.trim()) {
      throw new Error('请先在设置中填写阿里云 DashScope API Key')
    }

    this.onChunk = onChunk
    onStatus?.('正在连接阿里云转写…')

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(getSttProxyWebSocketUrl())
      this.ws = ws
      let settled = false

      const finish = (err?: Error): void => {
        if (settled) return
        settled = true
        if (err) reject(err)
        else resolve()
      }

      const timeout = window.setTimeout(() => {
        finish(new Error('连接转写服务超时'))
        ws.close()
      }, 30_000)

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'start', config }))
      }

      ws.onmessage = (event) => {
        if (typeof event.data !== 'string') return
        let msg: ProxyMessage
        try {
          msg = JSON.parse(event.data) as ProxyMessage
        } catch {
          return
        }

        if (msg.type === 'ready') {
          window.clearTimeout(timeout)
          onStatus?.('')
          finish()
          return
        }

        if (msg.type === 'chunk') {
          this.onChunk?.(msg.chunk)
          return
        }

        if (msg.type === 'error') {
          window.clearTimeout(timeout)
          finish(new Error(msg.message))
        }
      }

      ws.onerror = () => {
        window.clearTimeout(timeout)
        finish(new Error('转写 WebSocket 连接失败'))
      }

      ws.onclose = () => {
        window.clearTimeout(timeout)
        if (!settled) finish(new Error('转写连接已关闭'))
      }
    })
  }

  /**
   * 推送 PCM16 16kHz 单声道音频
   * @param pcm - 音频数据
   */
  processPcm(pcm: ArrayBuffer): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(pcm)
    }
  }

  /** 停止转写 */
  stop(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'stop' }))
      } catch {
        /* ignore */
      }
    }
    this.ws?.close()
    this.ws = null
    this.onChunk = null
  }
}
