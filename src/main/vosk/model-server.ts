import { createServer, type Server } from 'http'
import { createReadStream, existsSync, statSync } from 'fs'
import { basename } from 'path'
import type { LocalWhisperSttConfig } from '../../shared/types'
import { ensureVoskModelsForStt, getModelTarGzPath } from './model-manager'

let server: Server | null = null
let port = 0
/** tar.gz 文件名 -> 绝对路径 */
const fileMap = new Map<string, string>()

/**
 * 启动本地 HTTP 服务供 Vosk Worker 拉取模型 tar.gz
 * @param stt - 转写配置
 * @param onProgress - 进度
 */
export async function startModelServer(
  stt: LocalWhisperSttConfig,
  onProgress?: (percent: number, detail: string) => void
): Promise<Record<string, string>> {
  const profiles = await ensureVoskModelsForStt(stt, onProgress)
  const urls: Record<string, string> = {}

  for (const profile of profiles) {
    const tarPath = getModelTarGzPath(profile)
    const fileName = basename(tarPath)
    fileMap.set(fileName, tarPath)
    urls[profile.id] = await resolveModelUrl(fileName)
  }

  return urls
}

/**
 * @param fileName - tar.gz 文件名
 */
function resolveModelUrl(fileName: string): Promise<string> {
  if (server && port > 0) {
    return Promise.resolve(`http://127.0.0.1:${port}/${fileName}`)
  }

  return new Promise((resolve, reject) => {
    server = createServer((req, res) => {
      const name = basename(decodeURIComponent(req.url?.split('?')[0] ?? ''))
      const path = fileMap.get(name)
      if (!path || !existsSync(path)) {
        res.statusCode = 404
        res.end('Not found')
        return
      }
      try {
        const stat = statSync(path)
        res.writeHead(200, {
          'Content-Type': 'application/gzip',
          'Content-Length': stat.size,
          'Access-Control-Allow-Origin': '*'
        })
        createReadStream(path).pipe(res)
      } catch (err) {
        res.statusCode = 500
        res.end(String(err))
      }
    })

    server.listen(0, '127.0.0.1', () => {
      const addr = server?.address()
      if (addr && typeof addr === 'object') {
        port = addr.port
        resolve(`http://127.0.0.1:${port}/${fileName}`)
      } else {
        reject(new Error('无法启动模型服务'))
      }
    })

    server.on('error', reject)
  })
}

/** 关闭模型 HTTP 服务 */
export function stopModelServer(): void {
  if (server) {
    server.close()
    server = null
    port = 0
    fileMap.clear()
  }
}
