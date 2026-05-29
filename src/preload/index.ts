import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { IpcChannels } from '../shared/ipc-channels'
import type { AppConfig, SessionRecord, TranscriptChunk } from '../shared/types'

/** 暴露给渲染进程的安全 API */
const api = {
  getDesktopSource: (): Promise<{ id: string; name: string }> =>
    ipcRenderer.invoke(IpcChannels.GET_DESKTOP_SOURCE),

  startRecording: (): Promise<{ success: boolean; session?: SessionRecord; error?: string }> =>
    ipcRenderer.invoke(IpcChannels.START_RECORDING),

  stopRecording: (): Promise<{ success: boolean; session?: SessionRecord; error?: string }> =>
    ipcRenderer.invoke(IpcChannels.STOP_RECORDING),

  sendAudioChunk: (data: ArrayBuffer): void => {
    ipcRenderer.send(IpcChannels.AUDIO_CHUNK, data)
  },

  onTranscriptChunk: (
    callback: (payload: TranscriptChunk & { fullTranscript: string; partial: string }) => void
  ): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      payload: TranscriptChunk & { fullTranscript: string; partial: string }
    ): void => callback(payload)
    ipcRenderer.on('transcript-chunk', handler)
    return () => ipcRenderer.removeListener('transcript-chunk', handler)
  },

  getConfig: (): Promise<AppConfig> => ipcRenderer.invoke(IpcChannels.GET_CONFIG),

  saveConfig: (config: Partial<AppConfig>): Promise<AppConfig> =>
    ipcRenderer.invoke(IpcChannels.SAVE_CONFIG, config),

  testStt: (): Promise<{ ok: boolean; message: string }> =>
    ipcRenderer.invoke(IpcChannels.TEST_STT),

  testLlm: (): Promise<{ ok: boolean; message: string }> =>
    ipcRenderer.invoke(IpcChannels.TEST_LLM),

  summarize: (
    sessionId: string,
    mode: 'brief' | 'minutes'
  ): Promise<SessionRecord> => ipcRenderer.invoke(IpcChannels.SUMMARIZE, { sessionId, mode }),

  getSessions: (): Promise<SessionRecord[]> => ipcRenderer.invoke(IpcChannels.GET_SESSIONS),

  getSession: (id: string): Promise<SessionRecord | null> =>
    ipcRenderer.invoke(IpcChannels.GET_SESSION, id),

  deleteSession: (id: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke(IpcChannels.DELETE_SESSION, id),

  exportSession: (id: string): Promise<string> =>
    ipcRenderer.invoke(IpcChannels.EXPORT_SESSION, id),

  polishTranscript: (sessionId: string): Promise<SessionRecord> =>
    ipcRenderer.invoke(IpcChannels.POLISH_TRANSCRIPT, sessionId),

  discardCurrentSession: (): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.DISCARD_CURRENT_SESSION)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-expect-error fallback
  window.electron = electronAPI
  // @ts-expect-error fallback
  window.api = api
}

export type MeetingScribeApi = typeof api
