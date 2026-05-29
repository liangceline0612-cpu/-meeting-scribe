import { useCallback, useEffect, useRef, useState } from 'react'
import { TranscriptPanel } from '../components/TranscriptPanel'
import { BrowserAudioCapture } from '../lib/browser-audio-capture'
import { BrowserDashScopeStt } from '../lib/dashscope-stt'
import type { SessionRecord } from '@shared/types'

type RecordState = 'idle' | 'capturing' | 'stopping'

interface RecordProps {
  needsSetup: boolean
  onOpenSettings: () => void
}

/**
 * 听课录制页（与桌面端排版一致，采音为浏览器标签页）
 */
export function Record({ needsSetup, onOpenSettings }: RecordProps): React.JSX.Element {
  const [state, setState] = useState<RecordState>('idle')
  const [transcript, setTranscript] = useState('')
  const [partial, setPartial] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [session, setSession] = useState<SessionRecord | null>(null)
  const [summarizing, setSummarizing] = useState<'brief' | 'minutes' | null>(null)
  const [polishing, setPolishing] = useState(false)
  const [summary, setSummary] = useState('')
  const [minutes, setMinutes] = useState('')

  const captureRef = useRef(new BrowserAudioCapture())
  const sttRef = useRef<BrowserDashScopeStt | null>(null)

  useEffect(() => {
    const unsub = window.api.onTranscriptChunk((payload) => {
      setTranscript(payload.fullTranscript)
      setPartial(payload.partial)
    })
    return unsub
  }, [])

  /** 仅测试录音（不连转写） */
  const handleStartAudioOnly = useCallback(async () => {
    setError(null)
    setTranscript('')
    setPartial('采音测试中（无转写）— 若能看到此状态且可停止，说明音频通道正常')
    let sessionStarted = false
    try {
      const result = await window.api.startRecording()
      sessionStarted = true
      if (!result.success || !result.session) {
        throw new Error(result.error ?? '启动失败')
      }
      await captureRef.current.start(() => {})
      setSession(result.session)
      setState('capturing')
    } catch (err) {
      captureRef.current.stop()
      if (sessionStarted) await window.api.discardCurrentSession()
      setError(err instanceof Error ? err.message : String(err))
      setState('idle')
      setPartial('')
    }
  }, [])

  const handleStart = useCallback(async () => {
    if (needsSetup) {
      onOpenSettings()
      setError('请先在设置中填写你自己的 API Key')
      return
    }
    setError(null)
    setTranscript('')
    setPartial('')
    setSummary('')
    setMinutes('')

    let sessionStarted = false

    try {
      const config = await window.api.getConfig()
      if (!config.stt.apiKey?.trim()) {
        throw new Error('请先在设置中填写阿里云 DashScope API Key')
      }

      const stt = new BrowserDashScopeStt()
      sttRef.current = stt

      await stt.start(
        config.stt,
        (chunk) => {
          if (chunk.isFinal) {
            window.api.setPartial('')
            void window.api.appendTranscript(chunk.text).then((s) => {
              if (s) setTranscript(s.transcript)
            })
          } else {
            window.api.setPartial(chunk.text)
          }
        },
        (msg) => window.api.setPartial(msg)
      )

      const result = await window.api.startRecording()
      sessionStarted = true
      if (!result.success || !result.session) {
        throw new Error(result.error ?? '启动录制失败')
      }

      await captureRef.current.start((pcm) => sttRef.current?.processPcm(pcm))

      setSession(result.session)
      setState('capturing')
      window.api.setPartial('')
    } catch (err) {
      captureRef.current.stop()
      sttRef.current?.stop()
      sttRef.current = null
      if (sessionStarted) await window.api.discardCurrentSession()
      setError(err instanceof Error ? err.message : String(err))
      setState('idle')
    }
  }, [needsSetup, onOpenSettings])

  const handleStop = useCallback(async () => {
    setState('stopping')
    captureRef.current.stop()
    sttRef.current?.stop()
    sttRef.current = null

    try {
      const result = await window.api.stopRecording()
      if (!result.success) throw new Error(result.error ?? '停止录制失败')
      if (result.session) {
        setSession(result.session)
        setTranscript(result.session.transcript)
        setSummary(result.session.summary ?? '')
        setMinutes(result.session.minutes ?? '')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      window.api.setPartial('')
      setPartial('')
      setState('idle')
    }
  }, [])

  const handlePolish = useCallback(async () => {
    if (!session) return
    setPolishing(true)
    setError(null)
    try {
      const updated = await window.api.polishTranscript(session.id)
      setSession(updated)
      setTranscript(updated.transcript)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setPolishing(false)
    }
  }, [session])

  const handleSummarize = useCallback(
    async (mode: 'brief' | 'minutes') => {
      if (!session) return
      setSummarizing(mode)
      setError(null)
      try {
        const updated = await window.api.summarize(session.id, mode)
        setSession(updated)
        if (mode === 'brief') setSummary(updated.summary ?? '')
        else setMinutes(updated.minutes ?? '')
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setSummarizing(null)
      }
    },
    [session]
  )

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(transcript + (partial ? '\n' + partial : ''))
  }, [transcript, partial])

  const isRecording = state === 'capturing'

  return (
    <div className="flex h-full flex-col gap-4">
      {needsSetup && (
        <div className="hint-box flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-secondary">
            <strong className="text-ink">首次使用：</strong>本链接不内置密钥，请先在「设置」填写你自己的阿里云与硅基流动
            API Key（仅存本浏览器）。
          </p>
          <button type="button" onClick={onOpenSettings} className="btn-primary shrink-0 px-4 py-2 text-sm">
            去填写 API Key
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {!isRecording ? (
          <>
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={state === 'stopping' || needsSetup}
              className="btn-primary"
            >
              开始收听
            </button>
            <button
              type="button"
              onClick={() => void handleStartAudioOnly()}
              disabled={state === 'stopping'}
              className="btn-secondary"
            >
              仅测试录音
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void handleStop()} className="btn-outline border-2">
            停止收听
          </button>
        )}
        <button
          type="button"
          onClick={handleCopy}
          disabled={!transcript && !partial}
          className="btn-secondary"
        >
          复制全文
        </button>
        {session && !isRecording && (
          <>
            <button
              type="button"
              onClick={() => void handlePolish()}
              disabled={polishing || !!summarizing || !transcript}
              className="btn-secondary"
            >
              {polishing ? '整理中…' : 'AI 整理转写'}
            </button>
            <button
              type="button"
              onClick={() => void handleSummarize('brief')}
              disabled={polishing || !!summarizing || !transcript}
              className="btn-secondary"
            >
              {summarizing === 'brief' ? '生成中…' : '生成摘要'}
            </button>
            <button
              type="button"
              onClick={() => void handleSummarize('minutes')}
              disabled={polishing || !!summarizing || !transcript}
              className="btn-secondary"
            >
              {summarizing === 'minutes' ? '生成中…' : '生成会议纪要'}
            </button>
          </>
        )}
        {state === 'capturing' && (
          <span className="text-sm text-ink-muted">阿里云 Fun-ASR 转写中…</span>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}

      <TranscriptPanel
        transcript={transcript}
        partial={partial}
        isRecording={isRecording}
        needsSetup={needsSetup}
      />

      {(summary || minutes) && (
        <div className="grid max-h-48 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
          {summary && (
            <div className="card p-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">摘要</h3>
              <pre className="whitespace-pre-wrap text-sm text-ink-secondary">{summary}</pre>
            </div>
          )}
          {minutes && (
            <div className="card p-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">会议纪要</h3>
              <pre className="whitespace-pre-wrap text-sm text-ink-secondary">{minutes}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
