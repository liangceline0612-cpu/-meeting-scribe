# 临时把 Node 加入 PATH，并执行 npm install（已移除需编译的 sharp 依赖）
$nodeDir = "C:\Program Files\nodejs"
if (-not (Test-Path "$nodeDir\node.exe")) {
  Write-Error "未找到 Node.js，请先安装: https://nodejs.org/"
  exit 1
}

$env:Path = "$nodeDir;" + $env:Path
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"

Set-Location $PSScriptRoot

# 清理上次失败残留（可选）
if (Test-Path "node_modules\sharp") {
  Write-Host "清理失败的 sharp 模块..."
  Remove-Item -Recurse -Force "node_modules\sharp" -ErrorAction SilentlyContinue
}

Write-Host "Node: $(node --version)"
Write-Host "npm:  $(npm --version)"
Write-Host "正在安装依赖，请稍候..."

npm install
if ($LASTEXITCODE -eq 0) {
  Write-Host ""
  Write-Host "安装成功！启动: powershell -File .\run-dev.ps1"
} else {
  Write-Host ""
  Write-Host "安装失败，退出码: $LASTEXITCODE"
  exit $LASTEXITCODE
}
