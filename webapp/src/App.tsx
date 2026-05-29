import { useEffect, useState } from 'react'
import { ThemeToggle } from './components/ThemeToggle'
import { Record } from './pages/Record'
import { Settings } from './pages/Settings'
import { History } from './pages/History'
import { isWebConfigComplete } from './lib/config-ready'
import type { AppConfig } from '@shared/types'

type Tab = 'record' | 'history' | 'settings'

const tabs: { id: Tab; label: string }[] = [
  { id: 'record', label: '听课' },
  { id: 'history', label: '笔记' },
  { id: 'settings', label: '设置' }
]

/**
 * 网页版根组件（桌面 1100×760，顶栏与 Electron 一致）
 */
export default function App(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('record')
  const [config, setConfig] = useState<AppConfig | null>(null)

  useEffect(() => {
    void window.api.getConfig().then(setConfig)
  }, [])

  /** 设置保存后刷新配置状态 */
  const refreshConfig = (): void => {
    void window.api.getConfig().then(setConfig)
  }

  const needsSetup = config ? !isWebConfigComplete(config) : true

  return (
    <div className="desktop-canvas">
      <div className="desktop-frame">
        <header className="web-header flex shrink-0 items-center gap-8 border-b border-surface-border bg-surface-raised px-8 py-5">
          <div className="flex shrink-0 items-baseline gap-3">
            <h1 className="text-xl font-semibold tracking-brand text-ink">AI课代表</h1>
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-faint">
              Class Rep
            </span>
          </div>
          <nav className="web-header__nav flex shrink-0 gap-0.5 rounded-md border border-surface-border bg-surface p-0.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`web-header__tab rounded px-4 py-1.5 text-sm transition ${
                  tab === t.id
                    ? 'bg-ink font-medium text-on-primary'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
                {t.id === 'settings' && needsSetup && (
                  <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-ink-muted align-middle" />
                )}
              </button>
            ))}
          </nav>
          <div className="web-header__actions ml-auto flex shrink-0 items-center gap-3">
            <ThemeToggle />
            <p className="web-header__tagline whitespace-nowrap text-xs text-ink-faint">
              系统音频 · 实时转写 · AI 纪要
            </p>
          </div>
        </header>
        <main
          className={`flex min-h-0 flex-1 flex-col px-8 py-6 ${
            tab === 'settings' ? 'overflow-y-auto' : 'overflow-hidden'
          }`}
        >
          {tab === 'record' && (
            <Record needsSetup={needsSetup} onOpenSettings={() => setTab('settings')} />
          )}
          {tab === 'history' && <History />}
          {tab === 'settings' && <Settings onSaved={refreshConfig} />}
        </main>
      </div>
    </div>
  )
}
