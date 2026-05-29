const TARGET_SAMPLE_RATE = 16000

/**
 * 将多声道样本下混为单声道
 * @param inputBuffer - 音频缓冲区
 */
function bufferToMono(inputBuffer: AudioBuffer): Float32Array {
  const length = inputBuffer.length
  const channels = inputBuffer.numberOfChannels
  if (channels === 1) {
    return inputBuffer.getChannelData(0).slice()
  }
  const mono = new Float32Array(length)
  for (let c = 0; c < channels; c++) {
    const ch = inputBuffer.getChannelData(c)
    for (let i = 0; i < length; i++) {
      mono[i] += ch[i] / channels
    }
  }
  return mono
}

/**
 * 线性重采样到 16kHz
 * @param samples - 单声道样本
 * @param sourceRate - 源采样率
 */
function resampleTo16k(samples: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === TARGET_SAMPLE_RATE) return samples
  const ratio = sourceRate / TARGET_SAMPLE_RATE
  const newLength = Math.floor(samples.length / ratio)
  const output = new Float32Array(newLength)
  for (let i = 0; i < newLength; i++) {
    const srcIndex = i * ratio
    const idx = Math.floor(srcIndex)
    const frac = srcIndex - idx
    const s0 = samples[idx] ?? 0
    const s1 = samples[idx + 1] ?? s0
    output[i] = s0 + (s1 - s0) * frac
  }
  return output
}

/**
 * Float32 转 PCM16
 * @param samples - 归一化浮点样本
 */
function floatToPcm16(samples: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(samples.length * 2)
  const view = new DataView(buffer)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buffer
}

/** 系统音频采集器（通过 getDisplayMedia + 主进程 loopback 处理器） */
export class SystemAudioCapture {
  private stream: MediaStream | null = null
  private audioContext: AudioContext | null = null
  private processor: ScriptProcessorNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private silentGain: GainNode | null = null
  private onPcm: ((data: ArrayBuffer) => void) | null = null

  /**
   * 开始采集系统音频
   * @param _sourceId - 保留参数，由主进程 displayMedia 处理器自动选择屏幕
   * @param onPcm - PCM16 16kHz 回调
   */
  async start(_sourceId: string, onPcm: (data: ArrayBuffer) => void): Promise<void> {
    this.onPcm = onPcm

    this.stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true
    })

    const audioTracks = this.stream.getAudioTracks()
    if (audioTracks.length === 0) {
      this.stop()
      throw new Error(
        '未能获取系统音频。请确认 Windows 10 20H2+，并在权限弹窗中勾选共享系统音频。'
      )
    }

    this.stream.getVideoTracks().forEach((t) => {
      t.stop()
      this.stream?.removeTrack(t)
    })

    this.audioContext = new AudioContext()
    const sampleRate = this.audioContext.sampleRate
    this.source = this.audioContext.createMediaStreamSource(this.stream)
    const channels = this.source.channelCount || 2

    this.processor = this.audioContext.createScriptProcessor(4096, channels, 1)
    this.processor.onaudioprocess = (event) => {
      const mono = bufferToMono(event.inputBuffer)
      const resampled = resampleTo16k(mono, sampleRate)
      const pcm = floatToPcm16(resampled)
      this.onPcm?.(pcm)
    }

    this.silentGain = this.audioContext.createGain()
    this.silentGain.gain.value = 0
    this.source.connect(this.processor)
    this.processor.connect(this.silentGain)
    this.silentGain.connect(this.audioContext.destination)
  }

  /** 停止采集并释放资源 */
  stop(): void {
    this.processor?.disconnect()
    this.source?.disconnect()
    this.silentGain?.disconnect()
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.audioContext?.close()
    this.processor = null
    this.source = null
    this.silentGain = null
    this.stream = null
    this.audioContext = null
    this.onPcm = null
  }
}
