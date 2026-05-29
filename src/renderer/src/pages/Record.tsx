import { useCallback, useEffect, useRef, useState } from 'react'
import { TranscriptPanel } from '../components/TranscriptPanel'
import { SystemAudioCapture } from '../lib/audio-capture'
import type { SessionRecord } from '../../../shared/types'

type RecordState = 'idle' | 'capturing' | 'stopping'

/**
 * 录制主页面
 */
export function Record(): React.JSX.Element {
  const [state, setState] = useState<RecordState>('idle')
  const [transcript, setTranscript] = useState('')
  const [partial, setPartial] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [session, setSession] = useState<SessionRecord | null>(null)
  const [summarizing, setSummarizing] = useState<'brief' | 'minutes' | null>(null)
  const [polishing, setPolishing] = useState(false)
  const [summary, setSummary] = useState('')
  const [minutes, setMinutes] = useState('')

  const captureRef = useRef(new SystemAudioCapture())

  useEffect(() => {
    const unsub = window.api.onTranscriptChunk((payload) => {
      setTranscript(payload.fullTranscript)
      setPartial(payload.partial)
    })
    return unsub
  }, [])

  /** 仅测试系统音频采集（不连转写） */
  const handleStartAudioOnly = useCallback(async () => {
    setError(null)
    setTranscript('')
    setPartial('采音测试中（无转写）— 若能看到此状态且可停止，说明系统音频通道正常')
    let sessionStarted = false
    try {
      const source = await window.api.getDesktopSource()
      const result = await window.api.startRecording()
      sessionStarted = true
      if (!result.success || !result.session) {
        throw new Error(result.error ?? '启动失败')
      }
      await captureRef.current.start(source.id, () => {})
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
    setError(null)
    setTranscript('')
    setPartial('')
    setSummary('')
    setMinutes('')

    let sessionStarted = false

    try {
      const source = await window.api.getDesktopSource()
      const result = await window.api.startRecording()
      sessionStarted = true
      if (!result.success || !result.session) {
        throw new Error(result.error ?? '启动录制失败')
      }

      await captureRef.current.start(source.id, (pcm) => {
        window.api.sendAudioChunk(pcm)
      })

      setSession(result.session)
      setState('capturing')
      setPartial('')
    } catch (err) {
      captureRef.current.stop()
      if (sessionStarted) {
        await window.api.discardCurrentSession()
      }
      setError(err instanceof Error ? err.message : String(err))
      setState('idle')
    }
  }, [])

  const handleStop = useCallback(async () => {
    setState('stopping')
    captureRef.current.stop()

    try {
      const result = await window.api.stopRecording()
      if (!result.success) {
        throw new Error(result.error ?? '停止录制失败')
      }
      if (result.session) {
        setSession(result.session)
        setTranscript(result.session.transcript)
        setSummary(result.session.summary ?? '')
        setMinutes(result.session.minutes ?? '')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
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
    const text = transcript + (partial ? '\n' + partial : '')
    void navigator.clipboard.writeText(text)
  }, [transcript, partial])

  const isRecording = state === 'capturing'

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {!isRecording ? (
          <>
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={state === 'stopping'}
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
              仅测试采音
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void handleStop()}
            className="btn-outline border-2"
          >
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

      <TranscriptPanel transcript={transcript} partial={partial} isRecording={isRecording} />

      {(summary || minutes) && (
        <div className="grid max-h-48 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
          {summary && (
            <div className="card p-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">
                摘要
              </h3>
              <pre className="whitespace-pre-wrap text-sm text-ink-secondary">{summary}</pre>
            </div>
          )}
          {minutes && (
            <div className="card p-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">
                会议纪要
              </h3>
              <pre className="whitespace-pre-wrap text-sm text-ink-secondary">{minutes}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
