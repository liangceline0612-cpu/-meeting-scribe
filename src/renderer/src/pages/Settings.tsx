import { useCallback, useEffect, useState } from 'react'
import type { AppConfig } from '../../../shared/types'

/** 阿里云百炼 API Key 获取页 */
const ALIYUN_API_KEY_URL = 'https://bailian.console.aliyun.com/?tab=model#/api-key'
/** 硅基流动 API Key 获取页 */
const SILICONFLOW_API_KEY_URL = 'https://cloud.siliconflow.cn/account/ak'

/**
 * 设置页面
 */
export function Settings(): React.JSX.Element {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [testing, setTesting] = useState<'stt' | 'llm' | null>(null)

  useEffect(() => {
    void window.api.getConfig().then(setConfig)
  }, [])

  const updateStt = useCallback((patch: Partial<AppConfig['stt']>) => {
    setConfig((c) => (c ? { ...c, stt: { ...c.stt, ...patch } } : c))
  }, [])

  const updateLlm = useCallback((patch: Partial<AppConfig['llm']>) => {
    setConfig((c) => (c ? { ...c, llm: { ...c.llm, ...patch } } : c))
  }, [])

  const applySiliconFlowPreset = useCallback(() => {
    updateLlm({
      baseUrl: 'https://api.siliconflow.cn/v1',
      apiKey: '',
      model: 'deepseek-ai/DeepSeek-V3'
    })
    setMessage({
      type: 'ok',
      text: '已填入硅基流动 + DeepSeek。请在下方填写 API Key 后保存并测试'
    })
  }, [updateLlm])

  const handleSave = useCallback(async () => {
    if (!config) return
    setSaving(true)
    setMessage(null)
    try {
      await window.api.saveConfig(config)
      setMessage({ type: 'ok', text: '配置已保存' })
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : String(err) })
    } finally {
      setSaving(false)
    }
  }, [config])

  const handleTestStt = useCallback(async () => {
    if (!config) return
    await window.api.saveConfig(config)
    setTesting('stt')
    setMessage(null)
    try {
      const result = await window.api.testStt()
      setMessage({ type: 'ok', text: `转写测试: ${result.message}` })
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : String(err) })
    } finally {
      setTesting(null)
    }
  }, [config])

  const handleTestLlm = useCallback(async () => {
    if (!config) return
    await window.api.saveConfig(config)
    setTesting('llm')
    setMessage(null)
    try {
      const result = await window.api.testLlm()
      setMessage({ type: 'ok', text: `大模型测试: ${result.message}` })
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : String(err) })
    } finally {
      setTesting(null)
    }
  }, [config])

  if (!config) {
    return <p className="text-ink-faint">加载配置中…</p>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 pb-10">
      <div className="hint-box">
        <strong className="text-ink">推荐配置：</strong>语音转写使用阿里云 Fun-ASR；摘要 / 纪要使用硅基流动上的
        DeepSeek 模型。
      </div>

      <section className="card p-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-ink-muted">
          语音转写（阿里云）
        </h2>
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            使用阿里云百炼实时语音识别 Fun-ASR，适合网课与会议，按量计费。
          </p>
          <label className="block">
            <span className="field-label">DashScope API Key</span>
            <input
              type="password"
              value={config.stt.apiKey}
              onChange={(e) => updateStt({ apiKey: e.target.value })}
              className="input-field"
              placeholder="sk-..."
            />
          </label>
          <div className="rounded-lg border border-surface-border bg-surface px-4 py-3 text-sm text-ink-secondary">
            <p className="mb-2 font-medium text-ink">密钥获取方式</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                登录{' '}
                <button
                  type="button"
                  className="text-ink underline"
                  onClick={() => void window.electron.shell.openExternal(ALIYUN_API_KEY_URL)}
                >
                  阿里云百炼控制台
                </button>
              </li>
              <li>开通「模型服务灵积 DashScope」/ 百炼服务（新用户通常有免费额度）</li>
              <li>进入「API-KEY 管理」→ 创建 API Key</li>
              <li>将 Key 粘贴到上方输入框，保存后点击「测试转写」</li>
            </ol>
            <p className="mt-2 text-xs text-ink-faint">
              文档：help.aliyun.com/zh/model-studio/get-api-key
            </p>
          </div>
          <label className="block">
            <span className="field-label">模型</span>
            <input
              type="text"
              value={config.stt.model}
              onChange={(e) => updateStt({ model: e.target.value })}
              className="input-field"
              placeholder="fun-asr-realtime"
            />
          </label>
          <label className="block">
            <span className="field-label">地域</span>
            <select
              value={config.stt.region}
              onChange={(e) => updateStt({ region: e.target.value as 'cn' | 'intl' })}
              className="input-field"
            >
              <option value="cn">中国内地（北京）</option>
              <option value="intl">国际（新加坡）</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm field-label">
            <input
              type="checkbox"
              checked={config.stt.semanticPunctuation}
              onChange={(e) => updateStt({ semanticPunctuation: e.target.checked })}
              className="rounded"
            />
            语义断句（适合会议/网课，带标点）
          </label>
          <label className="block">
            <span className="field-label">语言提示（可选，留空自动识别中英）</span>
            <input
              type="text"
              value={config.stt.languageHint}
              onChange={(e) => updateStt({ languageHint: e.target.value })}
              className="input-field"
              placeholder="留空或 zh / en"
            />
          </label>
          <button
            type="button"
            onClick={() => void handleTestStt()}
            disabled={testing !== null}
            className="btn-secondary"
          >
            {testing === 'stt' ? '测试中…' : '测试转写'}
          </button>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-ink-muted">
          大模型（摘要 / 纪要）
        </h2>
        <p className="mb-4 text-sm text-ink-muted">
          通过硅基流动调用 DeepSeek，用于「AI 整理转写 / 生成摘要 / 生成会议纪要」。
        </p>
        <div className="space-y-4">
          <button type="button" onClick={applySiliconFlowPreset} className="btn-outline text-sm">
            一键填入硅基流动 + DeepSeek
          </button>
          <label className="block">
            <span className="field-label">API Base URL</span>
            <input
              type="url"
              value={config.llm.baseUrl}
              onChange={(e) => updateLlm({ baseUrl: e.target.value })}
              className="input-field"
            />
          </label>
          <label className="block">
            <span className="field-label">硅基流动 API Key</span>
            <input
              type="password"
              value={config.llm.apiKey}
              onChange={(e) => updateLlm({ apiKey: e.target.value })}
              className="input-field"
              placeholder="sk-..."
            />
          </label>
          <div className="rounded-lg border border-surface-border bg-surface px-4 py-3 text-sm text-ink-secondary">
            <p className="mb-2 font-medium text-ink">密钥获取方式</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                注册并登录{' '}
                <button
                  type="button"
                  className="text-ink underline"
                  onClick={() => void window.electron.shell.openExternal('https://cloud.siliconflow.cn/')}
                >
                  硅基流动
                </button>
              </li>
              <li>
                打开{' '}
                <button
                  type="button"
                  className="text-ink underline"
                  onClick={() => void window.electron.shell.openExternal(SILICONFLOW_API_KEY_URL)}
                >
                  API 密钥管理
                </button>{' '}
                页面
              </li>
              <li>新建 API Key 并复制到上方输入框</li>
              <li>保存后点击「测试大模型连接」</li>
            </ol>
          </div>
          <label className="block">
            <span className="field-label">模型名称</span>
            <input
              type="text"
              value={config.llm.model}
              onChange={(e) => updateLlm({ model: e.target.value })}
              className="input-field"
              placeholder="deepseek-ai/DeepSeek-V3"
            />
          </label>
          <button
            type="button"
            onClick={() => void handleTestLlm()}
            disabled={testing !== null}
            className="btn-secondary"
          >
            {testing === 'llm' ? '测试中…' : '测试大模型连接'}
          </button>
        </div>
      </section>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="btn-primary"
        >
          {saving ? '保存中…' : '保存配置'}
        </button>
        {message && (
          <span className={message.type === 'ok' ? 'text-ink-secondary' : 'text-ink-muted'}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  )
}
