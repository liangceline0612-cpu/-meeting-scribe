import { app, shell, BrowserWindow, ipcMain, desktopCapturer, session, Tray, Menu, nativeImage } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { IpcChannels } from '../shared/ipc-channels'
import { getConfig, saveConfig } from './store/config-store'
import {
  listSessions,
  getSession,
  deleteSession,
  saveSession,
  exportSessionMarkdown
} from './store/session-store'
import { recordingService } from './recording/recording-service'
import { OpenAICompatibleProvider } from './llm/openai-compatible'
import { createTranscriptionProvider } from './transcription/factory'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null

/**
 * 创建主窗口
 */
function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'AI课代表',
    backgroundColor: '#09090b',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  recordingService.setMainWindow(mainWindow)

  mainWindow.on('close', (e) => {
    if (recordingService.isRecording()) {
      e.preventDefault()
      mainWindow?.hide()
    }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/**
 * 注册 IPC 处理器
 */
function registerIpc(): void {
  ipcMain.handle(IpcChannels.GET_DESKTOP_SOURCE, async () => {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 0, height: 0 }
    })
    if (sources.length === 0) {
      throw new Error('未找到可用的屏幕源，请检查系统权限')
    }
    const primary = sources.find((s) => s.name.toLowerCase().includes('screen')) ?? sources[0]
    return { id: primary.id, name: primary.name }
  })

  ipcMain.handle(IpcChannels.START_RECORDING, async () => {
    try {
      const session = await recordingService.start()
      return { success: true, session }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: message }
    }
  })

  ipcMain.handle(IpcChannels.STOP_RECORDING, async () => {
    try {
      const session = await recordingService.stop()
      return { success: true, session }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: message }
    }
  })

  ipcMain.on(IpcChannels.AUDIO_CHUNK, (_event, data: ArrayBuffer) => {
    if (recordingService.isRecording()) {
      recordingService.pushAudio(Buffer.from(data))
    }
  })

  ipcMain.handle(IpcChannels.GET_CONFIG, () => getConfig())

  ipcMain.handle(IpcChannels.SAVE_CONFIG, (_event, config) => {
    return saveConfig(config)
  })

  ipcMain.handle(IpcChannels.TEST_STT, async () => {
    const config = getConfig()
    if (!config.stt.apiKey?.trim()) {
      throw new Error('请填写 DashScope API Key')
    }
    const provider = createTranscriptionProvider()
    await provider.start(config.stt, () => {})
    const silence = Buffer.alloc(3200)
    for (let i = 0; i < 3; i++) {
      provider.pushAudio(silence)
    }
    await new Promise((r) => setTimeout(r, 1500))
    await provider.stop()
    return { ok: true, message: 'DashScope Fun-ASR 连接成功（静音测试无文字属正常）' }
  })

  ipcMain.handle(IpcChannels.TEST_LLM, async () => {
    const config = getConfig()
    const llm = new OpenAICompatibleProvider(config.llm)
    const result = await llm.summarize('这是一段测试文本，用于验证 API 连接。', 'brief')
    return { ok: true, message: `模型 ${config.llm.model}：${result.slice(0, 60)}…` }
  })

  ipcMain.handle(IpcChannels.POLISH_TRANSCRIPT, async (_event, sessionId: string) => {
    const session = getSession(sessionId)
    if (!session) throw new Error('会话不存在')
    if (!session.transcript?.trim()) throw new Error('转写内容为空')
    const config = getConfig()
    const llm = new OpenAICompatibleProvider(config.llm)
    const polished = await llm.polishTranscript(session.transcript)
    session.transcript = polished
    saveSession(session)
    return session
  })

  ipcMain.handle(
    IpcChannels.SUMMARIZE,
    async (_event, payload: { sessionId: string; mode: 'brief' | 'minutes' }) => {
      const session = getSession(payload.sessionId)
      if (!session) throw new Error('会话不存在')
      const config = getConfig()
      const llm = new OpenAICompatibleProvider(config.llm)
      const result = await llm.summarize(session.transcript, payload.mode)
      if (payload.mode === 'brief') {
        session.summary = result
      } else {
        session.minutes = result
      }
      saveSession(session)
      return session
    }
  )

  ipcMain.handle(IpcChannels.GET_SESSIONS, () => listSessions())

  ipcMain.handle(IpcChannels.GET_SESSION, (_event, id: string) => getSession(id))

  ipcMain.handle(IpcChannels.DELETE_SESSION, (_event, id: string) => {
    deleteSession(id)
    return { ok: true }
  })

  ipcMain.handle(IpcChannels.EXPORT_SESSION, (_event, id: string) => {
    const session = getSession(id)
    if (!session) throw new Error('会话不存在')
    return exportSessionMarkdown(session)
  })

  ipcMain.handle(IpcChannels.DISCARD_CURRENT_SESSION, () => {
    const session = recordingService.getCurrentSession()
    if (session && !session.transcript?.trim()) {
      deleteSession(session.id)
    }
    recordingService.discardCurrentSession()
  })
}

/**
 * 创建系统托盘（最小化后仍可继续录制）
 */
function createTray(): void {
  const icon = nativeImage.createEmpty()
  tray = new Tray(icon)
  tray.setToolTip('AI课代表')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: '显示窗口',
        click: () => {
          mainWindow?.show()
          mainWindow?.focus()
        }
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          app.quit()
        }
      }
    ])
  )
  tray.on('double-click', () => {
    mainWindow?.show()
    mainWindow?.focus()
  })
}

/**
 * 配置显示器媒体请求处理器，启用 Windows 系统音频环回
 */
function setupDisplayMediaHandler(): void {
  session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
    desktopCapturer
      .getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
      .then((sources) => {
        const source = sources.find((s) => s.id) ?? sources[0]
        if (!source) {
          callback({})
          return
        }
        callback({ video: source, audio: 'loopback' })
      })
      .catch(() => callback({}))
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.meetingscribe.app')
  setupDisplayMediaHandler()
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })
  registerIpc()
  createWindow()
  createTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
