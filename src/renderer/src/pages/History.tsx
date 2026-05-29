import { useCallback, useEffect, useState } from 'react'
import { format } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import type { SessionRecord } from '../../../shared/types'

/**
 * 历史会话页面
 */
export function History(): React.JSX.Element {
  const [sessions, setSessions] = useState<SessionRecord[]>([])
  const [selected, setSelected] = useState<SessionRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [summarizing, setSummarizing] = useState<'brief' | 'minutes' | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const loadSessions = useCallback(async () => {
    setLoading(true)
    const list = await window.api.getSessions()
    setSessions(list)
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  const handleSelect = useCallback(async (id: string) => {
    const session = await window.api.getSession(id)
    setSelected(session)
    setMessage(null)
  }, [])

  const handleDelete = useCallback(
    async (id: string) => {
      await window.api.deleteSession(id)
      if (selected?.id === id) setSelected(null)
      await loadSessions()
    },
    [selected, loadSessions]
  )

  const handleExport = useCallback(async (id: string) => {
    const md = await window.api.exportSession(id)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meeting-${id.slice(0, 8)}.md`
    a.click()
    URL.revokeObjectURL(url)
    setMessage('已导出 Markdown')
  }, [])

  const handleSummarize = useCallback(
    async (mode: 'brief' | 'minutes') => {
      if (!selected) return
      setSummarizing(mode)
      setMessage(null)
      try {
        const updated = await window.api.summarize(selected.id, mode)
        setSelected(updated)
        await loadSessions()
        setMessage(mode === 'brief' ? '摘要已生成' : '会议纪要已生成')
      } catch (err) {
        setMessage(err instanceof Error ? err.message : String(err))
      } finally {
        setSummarizing(null)
      }
    },
    [selected, loadSessions]
  )

  const preview = (s: SessionRecord): string => {
    const t = s.transcript.trim()
    if (!t) return '（无转写内容）'
    return t.length > 60 ? `${t.slice(0, 60)}…` : t
  }

  return (
    <div className="flex h-full gap-4">
      <aside className="card w-72 shrink-0 overflow-y-auto">
        <div className="border-b border-surface-border px-4 py-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
          历史笔记
        </div>
        {loading ? (
          <p className="p-4 text-sm text-ink-faint">加载中…</p>
        ) : sessions.length === 0 ? (
          <p className="p-4 text-sm text-ink-faint">暂无历史记录</p>
        ) : (
          <ul>
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => void handleSelect(s.id)}
                  className={`list-item-interactive w-full border-b border-surface-border px-4 py-3 text-left ${
                    selected?.id === s.id ? 'list-item-selected' : ''
                  }`}
                >
                  <div className="text-sm font-medium text-ink">{s.title}</div>
                  <div className="mt-1 text-xs text-ink-faint">
                    {format(new Date(s.startedAt), 'MM-dd HH:mm', { locale: zhCN })}
                  </div>
                  <p className="mt-1 truncate text-xs text-ink-muted">{preview(s)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <main className="card flex flex-1 flex-col overflow-hidden">
        {selected ? (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-surface-border px-4 py-3">
              <h2 className="flex-1 text-sm font-medium text-ink">{selected.title}</h2>
              <button
                type="button"
                onClick={() => void handleSummarize('brief')}
                disabled={!!summarizing || !selected.transcript}
                className="btn-secondary px-3 py-1 text-xs"
              >
                {summarizing === 'brief' ? '…' : '摘要'}
              </button>
              <button
                type="button"
                onClick={() => void handleSummarize('minutes')}
                disabled={!!summarizing || !selected.transcript}
                className="btn-secondary px-3 py-1 text-xs"
              >
                {summarizing === 'minutes' ? '…' : '纪要'}
              </button>
              <button
                type="button"
                onClick={() => void handleExport(selected.id)}
                className="btn-secondary px-3 py-1 text-xs"
              >
                导出 MD
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(selected.id)}
                className="btn-secondary px-3 py-1 text-xs text-ink-muted"
              >
                删除
              </button>
            </div>
            {message && (
              <p className="border-b border-surface-border px-4 py-2 text-xs text-ink-muted">
                {message}
              </p>
            )}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <section>
                <h3 className="mb-2 text-xs font-medium uppercase text-ink-faint">转写全文</h3>
                <pre className="whitespace-pre-wrap text-sm text-ink-secondary">
                  {selected.transcript || '（无内容）'}
                </pre>
              </section>
              {selected.summary && (
                <section>
                  <h3 className="mb-2 text-xs font-medium uppercase text-ink-faint">摘要</h3>
                  <pre className="whitespace-pre-wrap text-sm text-ink-secondary">{selected.summary}</pre>
                </section>
              )}
              {selected.minutes && (
                <section>
                  <h3 className="mb-2 text-xs font-medium uppercase text-ink-faint">会议纪要</h3>
                  <pre className="whitespace-pre-wrap text-sm text-ink-secondary">{selected.minutes}</pre>
                </section>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-ink-faint">
            选择左侧会话查看详情
          </div>
        )}
      </main>
    </div>
  )
}
