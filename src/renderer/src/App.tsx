import { useState } from 'react'
import { ThemeToggle } from './components/ThemeToggle'
import { Record } from './pages/Record'
import { Settings } from './pages/Settings'
import { History } from './pages/History'

type Tab = 'record' | 'history' | 'settings'

const tabs: { id: Tab; label: string }[] = [
  { id: 'record', label: '听课' },
  { id: 'history', label: '笔记' },
  { id: 'settings', label: '设置' }
]

/**
 * 应用根组件
 */
export default function App(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('record')

  return (
    <div className="flex h-screen flex-col bg-surface text-ink">
      <header className="flex shrink-0 items-center gap-8 border-b border-surface-border bg-surface-raised px-8 py-5">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-brand text-ink">AI课代表</h1>
          <span className="hidden text-[10px] font-medium uppercase tracking-[0.2em] text-ink-faint sm:inline">
            Class Rep
          </span>
        </div>
        <nav className="flex gap-0.5 rounded-md border border-surface-border bg-surface p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded px-4 py-1.5 text-sm transition ${
                tab === t.id
                  ? 'bg-ink font-medium text-on-primary'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <ThemeToggle />
          <p className="hidden text-xs text-ink-faint md:block">
            系统音频 · 实时转写 · AI 纪要
          </p>
        </div>
      </header>
      <main
        className={`flex min-h-0 flex-1 flex-col px-8 py-6 ${
          tab === 'settings' ? 'overflow-y-auto' : 'overflow-hidden'
        }`}
      >
        {tab === 'record' && <Record />}
        {tab === 'history' && <History />}
        {tab === 'settings' && <Settings />}
      </main>
    </div>
  )
}
