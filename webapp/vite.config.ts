import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

/** 开发环境挂载 DashScope 转写 WebSocket 代理 */
function sttProxyPlugin() {
  return {
    name: 'stt-proxy',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        void import('../server/stt-proxy.mjs').then(({ attachSttProxy }) => {
          if (server.httpServer) attachSttProxy(server.httpServer)
        })
      })
    }
  }
}

/** 与阿里云 nginx /meeting-scribe/ 路径一致 */
export default defineConfig({
  root: __dirname,
  plugins: [react(), sttProxyPlugin()],
  base: '/meeting-scribe/',
  resolve: {
    alias: {
      '@shared': resolve(__dirname, '../src/shared')
    }
  },
  build: {
    outDir: resolve(__dirname, '../dist-web'),
    emptyOutDir: true
  },
  server: {
    host: true,
    port: 5176,
    strictPort: true,
    proxy: {
      '/llm-proxy': {
        target: 'https://api.siliconflow.cn',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/llm-proxy/, '/v1'),
        router: (req) => {
          const base = req.headers['x-llm-base-url']
          if (typeof base === 'string' && base.trim()) {
            try {
              const host = base.trim().replace(/\/$/, '')
              const normalized = host.endsWith('/v1') ? host.slice(0, -3) : host
              const u = new URL(normalized)
              return `${u.protocol}//${u.host}`
            } catch {
              /* fallback */
            }
          }
          return 'https://api.siliconflow.cn'
        }
      }
    }
  }
})
