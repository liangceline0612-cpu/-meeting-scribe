import { useEffect, useRef } from 'react'

interface TranscriptPanelProps {
  transcript: string
  partial: string
  isRecording: boolean
}

/**
 * 实时转写展示面板
 */
export function TranscriptPanel({
  transcript,
  partial,
  isRecording
}: TranscriptPanelProps): React.JSX.Element {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcript, partial])

  return (
    <div className="card flex flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-surface-border px-5 py-3">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          实时转写
        </span>
        {isRecording && (
          <span className="flex items-center gap-2 text-xs text-ink-secondary">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
            录制中
          </span>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-ink">
        {transcript || partial ? (
          <>
            <span>{transcript}</span>
            {partial && <span className="text-ink-muted">{partial}</span>}
          </>
        ) : (
          <p className="text-ink-faint">
            {isRecording
              ? '正在收听系统音频，转写内容将显示在这里…'
              : '点击「开始收听」捕获电脑播放的声音并实时转写'}
          </p>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
