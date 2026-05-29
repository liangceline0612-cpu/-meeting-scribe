/**
 * DashScope 实时转写 WebSocket 代理（浏览器无法自定义 WS 鉴权头）
 */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const { WebSocketServer, WebSocket } = require(path.join(__dirname, 'node_modules/ws'))

const WS_CN = 'wss://dashscope.aliyuncs.com/api-ws/v1/inference/'
const WS_INTL = 'wss://dashscope-intl.aliyuncs.com/api-ws/v1/inference/'

/**
 * @param {import('node:http').Server} httpServer
 */
export function attachSttProxy(httpServer) {
  const wss = new WebSocketServer({ noServer: true })

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname
    if (!pathname.endsWith('/api/stt-proxy') && !pathname.endsWith('/stt-proxy')) return
    wss.handleUpgrade(request, socket, head, (client) => {
      handleClient(client)
    })
  })
}

/**
 * @param {import('ws').WebSocket} client
 */
function handleClient(client) {
  /** @type {WebSocket | null} */
  let upstream = null
  let taskId = ''
  let taskStarted = false
  /** @type {Buffer[]} */
  const audioQueue = []
  let closed = false

  /**
   * @param {object} payload
   */
  function sendJson(payload) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(payload))
    }
  }

  /**
   * @param {string} message
   */
  function fail(message) {
    sendJson({ type: 'error', message })
    cleanup()
  }

  function cleanup() {
    if (closed) return
    closed = true
    try {
      upstream?.close()
    } catch {
      /* ignore */
    }
    try {
      client.close()
    } catch {
      /* ignore */
    }
  }

  /**
   * @param {import('ws').RawData} data
   */
  function onUpstreamMessage(data) {
    let message
    try {
      message = JSON.parse(data.toString())
    } catch {
      return
    }

    const event = message.header?.event
    if (event === 'task-started') {
      taskStarted = true
      for (const buf of audioQueue) upstream?.send(buf)
      audioQueue.length = 0
      sendJson({ type: 'ready' })
      return
    }

    if (event === 'result-generated') {
      const sentence = message.payload?.output?.sentence
      const text = sentence?.text?.trim()
      if (text) {
        sendJson({
          type: 'chunk',
          chunk: { text, isFinal: sentence?.sentence_end === true }
        })
      }
      return
    }

    if (event === 'task-failed') {
      fail(message.header?.error_message ?? 'DashScope 转写任务失败')
    }
  }

  /**
   * @param {Record<string, unknown>} config
   */
  function connectUpstream(config) {
    const apiKey = String(config.apiKey || '').trim()
    if (!apiKey) {
      fail('请填写 DashScope API Key')
      return
    }

    const region = config.region === 'intl' ? 'intl' : 'cn'
    const url = region === 'intl' ? WS_INTL : WS_CN
    taskId = randomUUID().replace(/-/g, '').slice(0, 32)

    upstream = new WebSocket(url, {
      headers: { Authorization: `bearer ${apiKey}` }
    })

    const connectTimeout = setTimeout(() => {
      fail('连接 DashScope 超时，请检查网络与 API Key')
    }, 30_000)

    upstream.on('open', () => {
      upstream?.send(
        JSON.stringify({
          header: {
            action: 'run-task',
            task_id: taskId,
            streaming: 'duplex'
          },
          payload: {
            task_group: 'audio',
            task: 'asr',
            function: 'recognition',
            model: String(config.model || 'fun-asr-realtime'),
            parameters: {
              format: 'pcm',
              sample_rate: 16000,
              semantic_punctuation_enabled: config.semanticPunctuation !== false,
              ...(String(config.languageHint || '').trim()
                ? { language_hints: [String(config.languageHint).trim()] }
                : {})
            },
            input: {}
          }
        })
      )
    })

    upstream.on('message', (data) => {
      clearTimeout(connectTimeout)
      onUpstreamMessage(data)
    })

    upstream.on('error', () => {
      clearTimeout(connectTimeout)
      if (!taskStarted) fail('DashScope 连接失败')
    })

    upstream.on('close', () => {
      clearTimeout(connectTimeout)
      if (!taskStarted && !closed) {
        fail('DashScope 连接已关闭，请检查 API Key 与账户余额')
      }
    })
  }

  client.on('message', (data, isBinary) => {
    if (closed) return

    if (!isBinary) {
      let msg
      try {
        msg = JSON.parse(data.toString())
      } catch {
        fail('无效的控制消息')
        return
      }

      if (msg.type === 'start') {
        connectUpstream(msg.config || {})
        return
      }

      if (msg.type === 'stop') {
        if (upstream?.readyState === WebSocket.OPEN && taskStarted) {
          upstream.send(
            JSON.stringify({
              header: {
                action: 'finish-task',
                task_id: taskId,
                streaming: 'duplex'
              },
              payload: { input: {} }
            })
          )
        }
        cleanup()
        return
      }

      return
    }

    if (!upstream || upstream.readyState !== WebSocket.OPEN) {
      audioQueue.push(Buffer.from(data))
      return
    }

    if (!taskStarted) {
      audioQueue.push(Buffer.from(data))
      return
    }

    upstream.send(data)
  })

  client.on('close', () => cleanup())
  client.on('error', () => cleanup())
}
