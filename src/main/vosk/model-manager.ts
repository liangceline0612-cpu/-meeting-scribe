import { app, shell } from 'electron'
import { execFile as execFileCb } from 'node:child_process'
import { promisify } from 'node:util'
import {
  cpSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  closeSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync
} from 'fs'
import http from 'http'
import https from 'https'
import { join } from 'path'
import { finished } from 'stream/promises'
import { URL } from 'url'
import type { LocalWhisperSttConfig } from '../../shared/types'
import { getProfilesForStt, type VoskModelProfile } from './model-catalog'

/** promisified execFile */
const execFile = promisify(execFileCb)

/** 手动下载说明页 */
export const MANUAL_MODEL_PAGE = 'https://hf-mirror.com/csukuangfj/vosk-models/tree/main'

/**
 * 模型存储目录
 */
export function getModelsDir(): string {
  const dir = join(app.getPath('userData'), 'models')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

/**
 * @param profile - 模型配置
 */
export function getModelZipPath(profile: VoskModelProfile): string {
  return join(getModelsDir(), profile.zipFile)
}

/**
 * @param profile - 模型配置
 */
export function getModelTarGzPath(profile: VoskModelProfile): string {
  return join(getModelsDir(), profile.tarGzFile)
}

/**
 * @param filePath - zip 路径
 */
function isValidZipFile(filePath: string): boolean {
  try {
    const fd = openSync(filePath, 'r')
    const header = Buffer.alloc(4)
    readSync(fd, header, 0, 4, 0)
    closeSync(fd)
    return header[0] === 0x50 && header[1] === 0x4b
  } catch {
    return false
  }
}

/**
 * @param filePath - 文件路径
 */
function isValidGzipFile(filePath: string): boolean {
  try {
    const fd = openSync(filePath, 'r')
    const header = Buffer.alloc(2)
    readSync(fd, header, 0, 2, 0)
    closeSync(fd)
    return header[0] === 0x1f && header[1] === 0x8b
  } catch {
    return false
  }
}

/**
 * @param profile - 模型配置
 */
export function isModelZipReady(profile: VoskModelProfile): boolean {
  const path = getModelZipPath(profile)
  if (!existsSync(path)) return false
  try {
    const size = statSync(path).size
    return size >= profile.minZipBytes && isValidZipFile(path)
  } catch {
    return false
  }
}

/**
 * @param profile - 模型配置
 */
export function isTarGzReady(profile: VoskModelProfile): boolean {
  const path = getModelTarGzPath(profile)
  if (!existsSync(path)) return false
  try {
    const size = statSync(path).size
    return size >= profile.minTarBytes && isValidGzipFile(path)
  } catch {
    return false
  }
}

/**
 * @param baseDir - 搜索起点
 */
function findModelRoot(baseDir: string): string | null {
  const amPath = join(baseDir, 'am')
  if (existsSync(amPath)) return baseDir
  try {
    for (const name of readdirSync(baseDir, { withFileTypes: true })) {
      if (!name.isDirectory()) continue
      const child = join(baseDir, name.name)
      if (existsSync(join(child, 'am'))) return child
    }
  } catch {
    return null
  }
  return null
}

/**
 * 删除可能被占用的文件（Windows 下重试）
 * @param filePath - 文件路径
 */
function safeUnlink(filePath: string): void {
  if (!existsSync(filePath)) return
  for (let i = 0; i < 5; i++) {
    try {
      unlinkSync(filePath)
      return
    } catch {
      if (i === 4) throw new Error(`无法删除文件（可能被占用）：${filePath}`)
      const until = Date.now() + 200
      while (Date.now() < until) {
        /* 等待释放文件锁 */
      }
    }
  }
}

/**
 * 将临时下载文件替换为目标 zip
 * @param partPath - .part 临时文件
 * @param dest - 目标 zip
 */
function commitDownload(partPath: string, dest: string): void {
  safeUnlink(dest)
  renameSync(partPath, dest)
}

/**
 * @param url - 下载地址
 * @param dest - 保存路径
 * @param minBytes - 最小有效体积
 * @param onProgress - 进度回调
 */
function downloadOnce(
  url: string,
  dest: string,
  minBytes: number,
  onProgress?: (percent: number, detail: string) => void
): Promise<void> {
  const partPath = `${dest}.part`
  safeUnlink(partPath)
  safeUnlink(dest)

  return new Promise((resolve, reject) => {
    const parsed = new URL(url)
    const lib = parsed.protocol === 'https:' ? https : http
    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'GET',
        headers: { 'User-Agent': 'AIKeDaiBiao/1.0' },
        rejectUnauthorized: false
      },
      (res) => {
        const code = res.statusCode ?? 0
        if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
          const next = new URL(res.headers.location, url).href
          res.resume()
          void downloadOnce(next, dest, minBytes, onProgress).then(resolve).catch(reject)
          return
        }
        if (code >= 400) {
          reject(new Error(`HTTP ${code}`))
          return
        }

        const total = Number(res.headers['content-length'] ?? 0)
        let received = 0
        const file = createWriteStream(partPath)

        res.on('data', (chunk: Buffer) => {
          received += chunk.length
          file.write(chunk)
          if (total > 0 && onProgress) {
            const percent = Math.min(99, Math.round((received / total) * 100))
            const mb = (received / 1024 / 1024).toFixed(1)
            const totalMb = (total / 1024 / 1024).toFixed(1)
            onProgress(percent, `已下载 ${mb} / ${totalMb} MB`)
          } else if (onProgress) {
            onProgress(0, `已下载 ${(received / 1024 / 1024).toFixed(1)} MB…`)
          }
        })
        res.on('end', () => {
          file.end()
          void finished(file)
            .then(() => {
              const size = statSync(partPath).size
              if (size < minBytes) {
                safeUnlink(partPath)
                reject(new Error(`文件不完整（${(size / 1024 / 1024).toFixed(1)} MB）`))
                return
              }
              try {
                commitDownload(partPath, dest)
              } catch (err) {
                reject(err instanceof Error ? err : new Error(String(err)))
                return
              }
              resolve()
            })
            .catch((err) => {
              safeUnlink(partPath)
              reject(err)
            })
        })
        res.on('error', (err) => {
          safeUnlink(partPath)
          reject(err)
        })
        file.on('error', (err) => {
          safeUnlink(partPath)
          reject(err)
        })
      }
    )
    req.on('error', reject)
    req.setTimeout(3_600_000, () => {
      req.destroy(new Error('下载超时'))
    })
    req.end()
  })
}

/**
 * @param profile - 模型配置
 * @param onProgress - 进度回调
 */
export async function ensureModelZip(
  profile: VoskModelProfile,
  onProgress?: (percent: number, detail: string) => void
): Promise<void> {
  if (isModelZipReady(profile)) {
    onProgress?.(100, `${profile.label} 已缓存`)
    return
  }

  const dest = getModelZipPath(profile)
  const partPath = `${dest}.part`
  safeUnlink(partPath)
  if (!isModelZipReady(profile)) {
    try {
      safeUnlink(dest)
    } catch {
      /* 残缺 zip 删不掉时仍尝试下载到 .part */
    }
  }

  let lastError: Error | null = null

  for (let i = 0; i < profile.downloadUrls.length; i++) {
    const url = profile.downloadUrls[i]
    const label = i === 0 ? '国内镜像' : `备用源 ${i}`
    const sizeHint = `${Math.round(profile.minZipBytes / 1024 / 1024)}MB+`
    onProgress?.(0, `下载 ${profile.label}（${sizeHint}，${label}）…`)
    try {
      await downloadOnce(url, dest, profile.minZipBytes, onProgress)
      onProgress?.(100, `${profile.label} 下载完成`)
      return
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      try {
        safeUnlink(dest)
        safeUnlink(partPath)
      } catch {
        /* ignore */
      }
    }
  }

  const eperm =
    lastError?.message.includes('EPERM') || lastError?.message.includes('operation not permitted')
  const script =
    profile.zipFile.includes('en-us') ? 'download-en-model.ps1' : 'download-model.ps1'
  const manualHint = eperm
    ? `\n权限错误：请先完全关闭本应用，在项目目录执行：\npowershell -ExecutionPolicy Bypass -File .\\${script}\n或浏览器下载 ${profile.zipFile} 放到：\n${getModelsDir()}`
    : `\n可执行 .\\${script} 或手动下载 ${profile.zipFile} 放到：\n${getModelsDir()}`

  throw new Error(`「${profile.label}」下载失败：${lastError?.message ?? '未知'}。${manualHint}`)
}

/**
 * @param profile - 模型配置
 * @param onProgress - 进度回调
 */
export async function prepareModelTarGz(
  profile: VoskModelProfile,
  onProgress?: (percent: number, detail: string) => void
): Promise<string> {
  if (isTarGzReady(profile)) {
    onProgress?.(100, `${profile.label} tar.gz 已就绪`)
    return getModelTarGzPath(profile)
  }

  await ensureModelZip(profile, onProgress)

  const modelsDir = getModelsDir()
  const zipPath = getModelZipPath(profile)
  const tarPath = getModelTarGzPath(profile)
  const extractPath = join(modelsDir, profile.extractFolder)
  const stagingPath = join(modelsDir, profile.stagingFolder)
  const modelInStaging = join(stagingPath, 'model')

  onProgress?.(10, `解压 ${profile.label}…`)

  if (existsSync(extractPath)) {
    rmSync(extractPath, { recursive: true, force: true })
  }
  await execFile('tar', ['-xf', zipPath], { cwd: modelsDir })

  const modelRoot = findModelRoot(extractPath) ?? findModelRoot(modelsDir)
  if (!modelRoot || !existsSync(join(modelRoot, 'am'))) {
    throw new Error(`解压 ${profile.zipFile} 失败，请删除 ${modelsDir} 后重试`)
  }

  onProgress?.(40, `打包 ${profile.label} 为 tar.gz…`)

  if (existsSync(stagingPath)) {
    rmSync(stagingPath, { recursive: true, force: true })
  }
  mkdirSync(modelInStaging, { recursive: true })
  cpSync(modelRoot, modelInStaging, { recursive: true })

  if (existsSync(tarPath)) {
    unlinkSync(tarPath)
  }
  await execFile('tar', ['-czf', tarPath, 'model'], { cwd: stagingPath })
  rmSync(stagingPath, { recursive: true, force: true })

  if (!isTarGzReady(profile)) {
    throw new Error(`tar.gz 打包失败：${tarPath}`)
  }

  onProgress?.(100, `${profile.label} 已就绪`)
  return tarPath
}

/**
 * 按转写配置准备全部模型
 * @param stt - 本地转写配置
 * @param onProgress - 进度回调
 */
export async function ensureVoskModelsForStt(
  stt: LocalWhisperSttConfig,
  onProgress?: (percent: number, detail: string) => void
): Promise<VoskModelProfile[]> {
  const profiles = getProfilesForStt(stt)
  for (const profile of profiles) {
    await prepareModelTarGz(profile, onProgress)
  }
  return profiles
}

/**
 * 在资源管理器中打开模型目录
 */
export function openModelsFolder(): void {
  shell.openPath(getModelsDir())
}

/** @deprecated 兼容旧引用 */
export function getModelZipPathLegacy(): string {
  return getModelZipPath(getProfilesForStt({ provider: 'local-whisper', language: 'chinese', modelSize: 'tiny' })[0])
}

export function isModelReady(): boolean {
  return isModelZipReady(getProfilesForStt({ provider: 'local-whisper', language: 'chinese', modelSize: 'tiny' })[0])
}

export async function ensureVoskModel(
  onProgress?: (percent: number, detail: string) => void
): Promise<void> {
  await ensureVoskModelsForStt(
    { provider: 'local-whisper', language: 'chinese', modelSize: 'tiny' },
    onProgress
  )
}
