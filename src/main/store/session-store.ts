import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import { format } from 'date-fns'
import type { SessionRecord } from '../../shared/types'

/**
 * 获取会话存储目录
 */
function getSessionsDir(): string {
  const dir = join(app.getPath('userData'), 'sessions')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

/**
 * 保存会话
 * @param session - 会话记录
 */
export function saveSession(session: SessionRecord): void {
  const path = join(getSessionsDir(), `${session.id}.json`)
  writeFileSync(path, JSON.stringify(session, null, 2), 'utf-8')
}

/**
 * 读取单个会话
 * @param id - 会话 ID
 */
export function getSession(id: string): SessionRecord | null {
  const path = join(getSessionsDir(), `${id}.json`)
  if (!existsSync(path)) return null
  return JSON.parse(readFileSync(path, 'utf-8')) as SessionRecord
}

/**
 * 列出所有会话（按开始时间倒序）
 */
export function listSessions(): SessionRecord[] {
  const dir = getSessionsDir()
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
  const sessions = files
    .map((f) => {
      try {
        return JSON.parse(readFileSync(join(dir, f), 'utf-8')) as SessionRecord
      } catch {
        return null
      }
    })
    .filter((s): s is SessionRecord => s !== null)
  return sessions.sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  )
}

/**
 * 删除会话
 * @param id - 会话 ID
 */
export function deleteSession(id: string): void {
  const path = join(getSessionsDir(), `${id}.json`)
  if (existsSync(path)) {
    unlinkSync(path)
  }
}

/**
 * 导出会话为 Markdown
 * @param session - 会话记录
 */
export function exportSessionMarkdown(session: SessionRecord): string {
  const lines: string[] = [
    `# ${session.title}`,
    '',
    `- 开始时间: ${format(new Date(session.startedAt), 'yyyy-MM-dd HH:mm:ss')}`,
    session.endedAt
      ? `- 结束时间: ${format(new Date(session.endedAt), 'yyyy-MM-dd HH:mm:ss')}`
      : '',
    '',
    '## 转写全文',
    '',
    session.transcript || '（无内容）',
    ''
  ]
  if (session.summary) {
    lines.push('## 摘要', '', session.summary, '')
  }
  if (session.minutes) {
    lines.push('## 会议纪要', '', session.minutes, '')
  }
  return lines.filter(Boolean).join('\n')
}
