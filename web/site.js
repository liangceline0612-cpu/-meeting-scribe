/**
 * 从 GitHub Releases 解析最新 Windows 安装包下载地址
 */
const GITHUB_REPO = 'liangceline0612-cpu/meeting-scribe'
const RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`
const FALLBACK_RELEASES = `https://github.com/${GITHUB_REPO}/releases/latest`

/**
 * @param {string} name
 * @returns {boolean}
 */
function isWindowsInstaller(name) {
  const lower = name.toLowerCase()
  return lower.endsWith('.exe') && (lower.includes('setup') || lower.includes('install'))
}

/**
 * @param {HTMLElement} btn
 * @param {HTMLElement} hint
 * @param {string} url
 * @param {string} message
 */
function setDownload(btn, hint, url, message) {
  btn.href = url
  btn.removeAttribute('aria-disabled')
  hint.textContent = message
}

/**
 * 初始化下载按钮
 */
async function initDownloadLink() {
  const btn = document.getElementById('download-btn')
  const hint = document.getElementById('download-hint')
  if (!btn || !hint) return

  btn.href = FALLBACK_RELEASES
  hint.textContent = '若暂无安装包，将跳转到 GitHub Releases 页面。'

  try {
    const res = await fetch(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' }
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const data = await res.json()
    const assets = data.assets || []
    const installer =
      assets.find((a) => isWindowsInstaller(a.name)) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.exe'))

    if (installer?.browser_download_url) {
      const version = data.tag_name || data.name || '最新版'
      setDownload(
        btn,
        hint,
        installer.browser_download_url,
        `当前版本：${version}（${installer.name}）`
      )
      return
    }

    if (data.html_url) {
      setDownload(btn, hint, data.html_url, '请在该页面选择 Windows 安装包下载。')
    }
  } catch {
    hint.textContent =
      '未能自动获取安装包，请点击按钮前往 GitHub Releases，或向分享者索取安装程序。'
  }
}

initDownloadLink()
