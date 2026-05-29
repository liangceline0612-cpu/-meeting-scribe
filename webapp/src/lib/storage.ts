import type { AppConfig, SessionRecord } from '@shared/types'

/** 网页版配置存储键（与桌面端 localStorage 隔离） */
const CONFIG_KEY = 'meeting-scribe-web-v2'
const LEGACY_CONFIG_KEY = 'meeting-scribe-config'
/** 升级版本号后，会清空已保存的 API Key（分享链接须自备密钥） */
const CONFIG_SCHEMA_VERSION = 3

const DB_NAME = 'meeting-scribe-web'
const DB_VERSION = 1
const STORE = 'sessions'

const defaultConfig: AppConfig = {
  stt: {
    provider: 'dashscope',
    apiKey: '',
    model: 'fun-asr-realtime',
    region: 'cn',
    semanticPunctuation: true,
    languageHint: ''
  },
  llm: {
    baseUrl: 'https://api.siliconflow.cn/v1',
    apiKey: '',
    model: 'deepseek-ai/DeepSeek-V3'
  },
  theme: 'light'
}

/**
 * 统一大模型 Base URL（弃用直连 DeepSeek）
 * @param value - 原始地址
 */
function normalizeLlmBaseUrl(value: unknown): string {
  const url = String(value || '').trim()
  if (!url || url.includes('api.deepseek.com') || url.includes('localhost')) {
    return defaultConfig.llm.baseUrl
  }
  return url
}

/**
 * 统一大模型名称
 * @param value - 原始模型名
 */
function normalizeLlmModel(value: unknown): string {
  const model = String(value || '').trim()
  if (!model || model === 'deepseek-chat') {
    return defaultConfig.llm.model
  }
  return model
}

/**
 * 将存储对象转为应用配置
 * @param raw - 原始对象
 * @param stripKeys - 是否清空 API Key
 */
function normalizeConfig(raw: Record<string, unknown>, stripKeys: boolean): AppConfig {
  const stt = (raw.stt as Record<string, unknown>) || {}
  const llm = (raw.llm as Record<string, unknown>) || {}
  const sttKey = stripKeys ? '' : String(stt.apiKey || '')
  let llmKey = stripKeys ? '' : String(llm.apiKey || '')
  if (llmKey.trim() === 'ollama') llmKey = ''

  return {
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    stt: {
      ...defaultConfig.stt,
      provider: 'dashscope',
      apiKey: sttKey,
      model: String(stt.model || defaultConfig.stt.model),
      region: stt.region === 'intl' ? 'intl' : 'cn',
      semanticPunctuation: stt.semanticPunctuation !== false,
      languageHint: String(stt.languageHint || '')
    },
    llm: {
      baseUrl: normalizeLlmBaseUrl(llm.baseUrl),
      apiKey: llmKey,
      model: normalizeLlmModel(llm.model)
    }
  }
}

/**
 * 写入配置到 localStorage
 * @param config - 应用配置
 */
function persistConfig(config: AppConfig): void {
  localStorage.setItem(
    CONFIG_KEY,
    JSON.stringify({ _v: CONFIG_SCHEMA_VERSION, ...config })
  )
}

/**
 * 读取应用配置
 */
export function getConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      if (parsed._v !== CONFIG_SCHEMA_VERSION) {
        const migrated = normalizeConfig(parsed, true)
        persistConfig(migrated)
        return migrated
      }
      return normalizeConfig(parsed, false)
    }

    const legacy = localStorage.getItem(LEGACY_CONFIG_KEY)
    if (legacy) {
      localStorage.removeItem(LEGACY_CONFIG_KEY)
      const migrated = normalizeConfig(JSON.parse(legacy) as Record<string, unknown>, true)
      persistConfig(migrated)
      return migrated
    }

    return { ...defaultConfig }
  } catch {
    return { ...defaultConfig }
  }
}

/**
 * 保存应用配置
 * @param patch - 部分配置
 */
export function saveConfig(patch: Partial<AppConfig>): AppConfig {
  const current = getConfig()
  const next: AppConfig = {
    ...current,
    ...patch,
    stt: patch.stt ? { ...current.stt, ...patch.stt } : current.stt,
    llm: patch.llm ? { ...current.llm, ...patch.llm } : current.llm,
    theme: patch.theme ?? current.theme
  }
  persistConfig(next)
  return next
}

/**
 * 清除本机已保存的 API Key（保留其它设置）
 */
export function clearStoredApiKeys(): AppConfig {
  const current = getConfig()
  const next: AppConfig = {
    ...current,
    stt: { ...current.stt, apiKey: '' },
    llm: { ...current.llm, apiKey: '' }
  }
  persistConfig(next)
  return next
}

/**
 * 打开 IndexedDB
 */
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
  })
}

/**
 * 列出所有会话（按开始时间倒序）
 */
export async function listSessions(): Promise<SessionRecord[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const req = store.getAll()
    req.onsuccess = () => {
      const list = (req.result as SessionRecord[]).sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      )
      resolve(list)
    }
    req.onerror = () => reject(req.error)
  })
}

/**
 * 读取单条会话
 * @param id - 会话 ID
 */
export async function getSession(id: string): Promise<SessionRecord | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(id)
    req.onsuccess = () => resolve((req.result as SessionRecord) ?? null)
    req.onerror = () => reject(req.error)
  })
}

/**
 * 保存会话
 * @param session - 会话记录
 */
export async function putSession(session: SessionRecord): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(session)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/**
 * 删除会话
 * @param id - 会话 ID
 */
export async function deleteSession(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/**
 * 导出 Markdown
 * @param session - 会话
 */
export function exportSessionMarkdown(session: SessionRecord): string {
  const fmt = (iso?: string) =>
    iso ? new Date(iso).toLocaleString('zh-CN') : '—'
  let md = `# ${session.title}\n\n`
  md += `- 开始时间: ${fmt(session.startedAt)}\n`
  md += `- 结束时间: ${fmt(session.endedAt)}\n\n`
  md += `## 转写全文\n\n${session.transcript || '（无）'}\n\n`
  if (session.summary) md += `## 摘要\n\n${session.summary}\n\n`
  if (session.minutes) md += `## 会议纪要\n\n${session.minutes}\n\n`
  return md
}
