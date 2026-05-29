/**
 * 通过 SSH 上传并安装到阿里云（密码由环境变量 SSH_PASSWORD 提供，勿写入仓库）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from 'ssh2'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')
const ZIP = path.join(ROOT, 'deploy-aliyun.zip')
const HOST = process.env.DEPLOY_HOST || '101.201.233.40'
const USER = process.env.DEPLOY_USER || 'root'
const PASSWORD = process.env.SSH_PASSWORD

if (!PASSWORD) {
  console.error('[ERROR] 请设置环境变量 SSH_PASSWORD')
  process.exit(1)
}
if (!fs.existsSync(ZIP)) {
  console.error('[ERROR] 未找到 deploy-aliyun.zip，请先运行 部署到阿里云.bat（含 npm run build:web）')
  process.exit(1)
}
if (!fs.existsSync(path.join(ROOT, 'dist-web', 'index.html'))) {
  console.error('[ERROR] 请先执行 npm run build:web')
  process.exit(1)
}

const INSTALL_CMD = `
set -e
cd /root
apt-get update -qq
apt-get install -y unzip
unzip -o deploy-aliyun.zip -d meeting-scribe
cd meeting-scribe
sed -i 's/\\r$//' deploy/aliyun/install-101.201.233.40.sh
chmod +x deploy/aliyun/install-101.201.233.40.sh
bash deploy/aliyun/install-101.201.233.40.sh
`.trim()

/**
 * @param {Client} conn
 * @returns {Promise<void>}
 */
function uploadZip(conn) {
  return new Promise((resolve, reject) => {
    conn.sftp((err, sftp) => {
      if (err) return reject(err)
      const remote = '/root/deploy-aliyun.zip'
      sftp.fastPut(ZIP, remote, (putErr) => {
        if (putErr) reject(putErr)
        else {
          console.log('[OK] 已上传', remote)
          resolve()
        }
      })
    })
  })
}

/**
 * @param {Client} conn
 * @returns {Promise<void>}
 */
function runInstall(conn) {
  return new Promise((resolve, reject) => {
    conn.exec(INSTALL_CMD, (err, stream) => {
      if (err) return reject(err)
      stream.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`安装脚本退出码 ${code}`))
      })
      stream.on('data', (d) => process.stdout.write(d))
      stream.stderr.on('data', (d) => process.stderr.write(d))
    })
  })
}

const conn = new Client()
conn
  .on('ready', async () => {
    console.log('[OK] SSH 已连接', HOST)
    try {
      await uploadZip(conn)
      console.log('[..] 正在远程安装...')
      await runInstall(conn)
      console.log('')
      console.log('========================================')
      console.log('部署完成！可分享链接：')
      console.log(`  http://${HOST}/meeting-scribe/`)
      console.log('  http://lxling.top/meeting-scribe/')
      console.log('========================================')
      conn.end()
      process.exit(0)
    } catch (e) {
      console.error('[FAILED]', e.message)
      conn.end()
      process.exit(1)
    }
  })
  .on('error', (e) => {
    console.error('[FAILED] SSH', e.message)
    process.exit(1)
  })
  .connect({
    host: HOST,
    port: 22,
    username: USER,
    password: PASSWORD,
    readyTimeout: 30000
  })
