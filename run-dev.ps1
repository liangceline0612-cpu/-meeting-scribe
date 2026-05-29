# 启动 Meeting Scribe 开发模式
$nodeDir = "C:\Program Files\nodejs"
$env:Path = "$nodeDir;" + $env:Path
Set-Location $PSScriptRoot
npm run dev
