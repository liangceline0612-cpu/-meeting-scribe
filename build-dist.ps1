# Build AI课代表 Windows desktop installer (NSIS)
$ErrorActionPreference = "Stop"

$nodeDir = "C:\Program Files\nodejs"
if (Test-Path $nodeDir) {
  $env:Path = "$nodeDir;" + $env:Path
}

Set-Location $PSScriptRoot

# 国内网络：Electron / electron-builder 二进制镜像（备用）
$env:ELECTRON_MIRROR = "https://cdn.npmmirror.com/binaries/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"

Write-Host "=== AI课代表 - Windows desktop build ===" -ForegroundColor Cyan
Write-Host ""

if (-not (Test-Path "node_modules")) {
  Write-Host "node_modules not found. Running install.ps1 ..." -ForegroundColor Yellow
  & "$PSScriptRoot\install.ps1"
}

$electronExe = Join-Path $PSScriptRoot "node_modules\electron\dist\electron.exe"
if (-not (Test-Path $electronExe)) {
  Write-Host "Electron runtime missing. Downloading via mirror ..." -ForegroundColor Yellow
  & "$PSScriptRoot\setup-electron.ps1"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "[1/2] Compiling (electron-vite build) ..." -ForegroundColor Gray
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "[2/2] Packaging installer (electron-builder) ..." -ForegroundColor Gray
Write-Host "Using local Electron: node_modules\electron\dist" -ForegroundColor DarkGray
npx electron-builder --win --config electron-builder.yml
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "Packaging failed. Common causes:" -ForegroundColor Red
  Write-Host "  - Network blocked (try VPN or run setup-electron.ps1)" -ForegroundColor Red
  Write-Host "  - winCodeSign symlink error: enable Windows Developer Mode, or use updated electron-builder.yml" -ForegroundColor Red
  exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Done. Output folder:" -ForegroundColor Green
Write-Host "  $PSScriptRoot\release\" -ForegroundColor White

$setup = Get-ChildItem -Path "$PSScriptRoot\release" -Filter "*Setup*.exe" -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1

if ($setup) {
  Write-Host ""
  Write-Host "Installer:" -ForegroundColor Green
  Write-Host "  $($setup.FullName)" -ForegroundColor White
} else {
  $portable = Join-Path $PSScriptRoot "release\win-unpacked\AI课代表.exe"
  if (Test-Path $portable) {
    Write-Host ""
    Write-Host "NSIS installer not found, but portable app exists:" -ForegroundColor Yellow
    Write-Host "  $portable" -ForegroundColor White
    Write-Host "  (You can zip win-unpacked folder to distribute)" -ForegroundColor DarkGray
  }
}
