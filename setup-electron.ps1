# Download Electron runtime via China mirror (fixes GitHub timeout)
$ErrorActionPreference = "Stop"

$nodeDir = "C:\Program Files\nodejs"
if (Test-Path $nodeDir) {
  $env:Path = "$nodeDir;" + $env:Path
}

Set-Location $PSScriptRoot

$env:ELECTRON_MIRROR = "https://cdn.npmmirror.com/binaries/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"

if (-not (Test-Path "node_modules\electron\install.js")) {
  Write-Host "Installing electron package ..." -ForegroundColor Yellow
  npm install electron@34.2.0 --save-dev
}

$electronExe = Join-Path $PSScriptRoot "node_modules\electron\dist\electron.exe"
if (Test-Path $electronExe) {
  Write-Host "Electron already present: $electronExe" -ForegroundColor Green
  exit 0
}

Write-Host "Downloading Electron (npmmirror) ..." -ForegroundColor Cyan
node "node_modules\electron\install.js"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Download failed. Check network or set HTTP_PROXY." -ForegroundColor Red
  exit 1
}

if (Test-Path $electronExe) {
  Write-Host "OK: $electronExe" -ForegroundColor Green
} else {
  Write-Host "install.js finished but electron.exe not found." -ForegroundColor Red
  exit 1
}
