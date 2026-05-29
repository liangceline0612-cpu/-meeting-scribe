/**
 * 去掉中文之间的多余空格（Vosk 常输出「你 好」）
 * @param text - 原始转写
 */
export function normalizeChineseTranscript(text: string): string {
  let s = text.trim().replace(/\s+/g, ' ')
  let prev = ''
  while (prev !== s) {
    prev = s
    s = s.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2')
  }
  return s
}

/**
 * 为一句最终结果补全句末标点
 * @param text - 单句转写
 */
export function punctuateFinalSegment(text: string): string {
  const s = normalizeChineseTranscript(text)
  if (!s) return s
  if (/[。！？；…!?]$/.test(s)) return s
  return `${s}。`
}

/**
 * 合并多段转写为可读段落
 * @param segments - 各句文本
 */
export function joinTranscriptSegments(segments: string[]): string {
  return segments.map((s) => punctuateFinalSegment(s)).filter(Boolean).join('')
}
