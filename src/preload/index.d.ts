import type { ElectronAPI } from '@electron-toolkit/preload'
import type { AppConfig, SessionRecord, TranscriptChunk } from '../shared/types'

export interface MeetingScribeApi {
  getDesktopSource: () => Promise<{ id: string; name: string }>
  startRecording: () => Promise<{ success: boolean; session?: SessionRecord; error?: string }>
  stopRecording: () => Promise<{ success: boolean; session?: SessionRecord; error?: string }>
  sendAudioChunk: (data: ArrayBuffer) => void
  onTranscriptChunk: (
    callback: (payload: TranscriptChunk & { fullTranscript: string; partial: string }) => void
  ) => () => void
  getConfig: () => Promise<AppConfig>
  saveConfig: (config: Partial<AppConfig>) => Promise<AppConfig>
  testStt: () => Promise<{ ok: boolean; message: string }>
  testLlm: () => Promise<{ ok: boolean; message: string }>
  summarize: (sessionId: string, mode: 'brief' | 'minutes') => Promise<SessionRecord>
  getSessions: () => Promise<SessionRecord[]>
  getSession: (id: string) => Promise<SessionRecord | null>
  deleteSession: (id: string) => Promise<{ ok: boolean }>
  exportSession: (id: string) => Promise<string>
  polishTranscript: (sessionId: string) => Promise<SessionRecord>
  discardCurrentSession: () => Promise<void>
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: MeetingScribeApi
  }
}

export {}
