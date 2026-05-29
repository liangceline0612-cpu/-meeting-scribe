import { normalizeChineseTranscript, punctuateFinalSegment } from '../../../shared/transcript-utils'

/** 每帧采样数 */
const FRAME_SAMPLES = 4096

/** 模型加载超时（毫秒） */
const MODEL_LOAD_TIMEOUT_MS = 180_000

type VoskModel = {
  KaldiRecognizer: new (sampleRate: number) => VoskRecognizer
  terminate: () => void
  on: (event: string, listener: (message: { result?: boolean; error?: string }) => void) => void
}

type VoskRecognizer = {
  acceptWaveformFloat: (buffer: Float32Array, sampleRate: number) => void
  on: (event: string, listener: (message: { result?: { text?: string; partial?: string } }) => void) => void
  remove: () => void
}

type Engine = {
  id: string
  model: VoskModel
  recognizer: VoskRecognizer
}

/**
 * 带超时的 Promise
 */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    promise
      .then((v) => {
        clearTimeout(timer)
        resolve(v)
      })
      .catch((e) => {
        clearTimeout(timer)
        reject(e)
      })
  })
}

/**
 * 是否以英文为主（用于英文模型结果筛选）
 * @param text - 识别文本
 */
function isMostlyEnglish(text: string): boolean {
  const t = text.trim()
  if (!t) return false
  const latin = (t.match(/[a-zA-Z]/g) ?? []).length
  if (latin >= 3 && latin / t.length >= 0.35) return true
  return /^[a-zA-Z0-9\s.,!?'"\-:;/()]+$/.test(t)
}

/**
 * 加载单个 Vosk 模型
 * @param modelUrl - tar.gz URL
 */
async function loadVoskModel(modelUrl: string): Promise<VoskModel> {
  const { Model } = await import('vosk-browser')
  return withTimeout(
    new Promise<VoskModel>((resolve, reject) => {
      const model = new Model(modelUrl, 0) as VoskModel
      model.on('load', (msg: { result?: boolean }) => {
        if (msg.result) resolve(model)
        else reject(new Error('Vosk 模型加载失败'))
      })
      model.on('error', (msg: { error?: string }) => {
        reject(new Error(msg.error ?? 'Vosk 模型加载出错'))
      })
    }),
    MODEL_LOAD_TIMEOUT_MS,
    '模型加载超时'
  )
}

/** 本地 Vosk 语音识别（支持中文 / 中英双模型） */
export class LocalVoskStt {
  private engines: Engine[] = []
  private onPartial: ((text: string) => void) | null = null
  private onFinal: ((text: string) => void) | null = null
  private lastCnPartial = ''
  private lastEnPartial = ''

  /**
   * 加载模型并初始化识别器
   * @param onStatus - 状态提示
   */
  async start(onStatus?: (msg: string) => void): Promise<void> {
    onStatus?.('正在准备本地语音模型…')

    const unsubProgress = window.api.onVoskModelProgress(({ percent, detail }) => {
      if (percent > 0 && percent < 100) {
        onStatus?.(`${detail}（${percent}%）`)
      } else {
        onStatus?.(detail)
      }
    })

    try {
      onStatus?.('检查/下载模型文件…')
      const { modelUrls } = await window.api.ensureVoskModel()
      const entries = Object.entries(modelUrls)

      for (let i = 0; i < entries.length; i++) {
        const [id, url] = entries[i]
        onStatus?.(`正在加载模型 ${i + 1}/${entries.length}（${id}）…`)
        const model = await loadVoskModel(url)
        const recognizer = new model.KaldiRecognizer(16000)
        const engine: Engine = { id, model, recognizer }
        this.wireRecognizer(engine)
        this.engines.push(engine)
      }

      onStatus?.(
        entries.length > 1 ? '中英双模型转写已就绪' : '本地转写已就绪'
      )
    } finally {
      unsubProgress()
    }
  }

  /**
   * @param engine - 识别引擎
   */
  private wireRecognizer(engine: Engine): void {
    const isEn = engine.id.startsWith('en')

    engine.recognizer.on('result', (msg) => {
      const raw = (msg.result?.text ?? '').trim()
      if (!raw) return
      if (isEn) {
        if (isMostlyEnglish(raw)) {
          this.onFinal?.(punctuateFinalSegment(raw))
        }
        return
      }
      this.onFinal?.(punctuateFinalSegment(raw))
    })

    engine.recognizer.on('partialresult', (msg) => {
      const raw = (msg.result?.partial ?? '').trim()
      if (!raw) return
      if (isEn) {
        this.lastEnPartial = isMostlyEnglish(raw) ? raw : ''
      } else {
        this.lastCnPartial = normalizeChineseTranscript(raw)
      }
      this.emitPartial()
    })
  }

  /** 合并中英文 partial 显示 */
  private emitPartial(): void {
    let line = this.lastCnPartial
    if (this.lastEnPartial) {
      line = line ? `${line} | ${this.lastEnPartial}` : this.lastEnPartial
    }
    if (line) this.onPartial?.(line)
  }

  setCallbacks(onPartial: (text: string) => void, onFinal: (text: string) => void): void {
    this.onPartial = onPartial
    this.onFinal = onFinal
  }

  processPcm(pcm: ArrayBuffer): void {
    for (const engine of this.engines) {
      const int16 = new Int16Array(pcm)
      for (let i = 0; i < int16.length; i += FRAME_SAMPLES) {
        const chunk = int16.subarray(i, i + FRAME_SAMPLES)
        if (chunk.length === 0) continue
        const float32 = new Float32Array(chunk.length)
        for (let j = 0; j < chunk.length; j++) {
          float32[j] = chunk[j] / 32768
        }
        engine.recognizer.acceptWaveformFloat(float32, 16000)
      }
    }
  }

  stop(): void {
    for (const engine of this.engines) {
      engine.recognizer.remove()
      engine.model.terminate()
    }
    this.engines = []
    this.onPartial = null
    this.onFinal = null
    this.lastCnPartial = ''
    this.lastEnPartial = ''
  }
}
