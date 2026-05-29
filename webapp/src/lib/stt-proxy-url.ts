/**
 * 获取 DashScope 转写 WebSocket 代理地址
 */
export function getSttProxyWebSocketUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const host = window.location.host

  if (import.meta.env.DEV) {
    return `${proto}//${host}/stt-proxy`
  }

  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  return `${proto}//${host}${base}/api/stt-proxy`
}
