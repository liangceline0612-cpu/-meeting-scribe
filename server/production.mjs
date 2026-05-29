/**
 * 阿里云生产环境：网页版 SPA + LLM 代理
 */
import http from 'node:http'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { attachSttProxy } from './stt-proxy.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')
const DIST_WEB = path.join(ROOT, 'dist-web')
const LEGACY_LANDING = path.join(ROOT, 'web')
const STATIC_ROOT = fs.existsSync(path.join(DIST_WEB, 'index.html')) ? DIST_WEB : LEGACY_LANDING
const PORT = Number(process.env.PORT) || 5175

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
}

/**
 * @param {import('node:http').IncomingMessage} req
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
async function handleLlmProxy(req, res) {
  try {
    const body = await readBody(req)
    const baseUrl = String(req.headers['x-llm-base-url'] || 'https://api.siliconflow.cn/v1').replace(
      /\/$/,
      ''
    )
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: String(req.headers.authorization || '')
      },
      body
    })
    const text = await upstream.text()
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json'
    })
    res.end(text)
  } catch {
    res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: { message: 'Upstream API unreachable' } }))
  }
}

/**
 * @param {import('node:http').ServerResponse} res
 * @param {string} filePath
 */
async function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase()
  const data = await fsp.readFile(filePath)
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
  res.end(data)
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
async function handleStatic(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host}`)
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
  if (!rel) rel = 'index.html'
  const filePath = path.normalize(path.join(STATIC_ROOT, rel))
  if (!filePath.startsWith(STATIC_ROOT)) {
    res.writeHead(403)
    res.end('Forbidden')
    return
  }
  try {
    const stat = await fsp.stat(filePath)
    if (stat.isFile()) {
      await sendFile(res, filePath)
      return
    }
  } catch {
    /* SPA fallback */
  }
  await sendFile(res, path.join(STATIC_ROOT, 'index.html'))
}

const server = http.createServer(async (req, res) => {
  const url = req.url || '/'
  if (req.method === 'POST' && (url === '/api/llm-proxy' || url.endsWith('/api/llm-proxy'))) {
    await handleLlmProxy(req, res)
    return
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    await handleStatic(req, res)
    return
  }
  res.writeHead(405)
  res.end('Method Not Allowed')
})

if (!fs.existsSync(path.join(STATIC_ROOT, 'index.html'))) {
  console.error('[ERROR] dist-web/index.html or web/index.html not found. Run: npm run build:web')
  process.exit(1)
}

server.listen(PORT, '0.0.0.0', () => {
  attachSttProxy(server)
  console.log('AI课代表 — 网页版生产服务')
  console.log(`  http://0.0.0.0:${PORT}`)
  console.log(`  static: ${STATIC_ROOT}`)
})
