@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo ========================================
echo   AI课代表网页版 — 打包上传阿里云
echo ========================================
echo.

where npm >nul 2>&1 || (echo 请先安装 Node.js & pause & exit /b 1)

echo [1/3] 构建网页版...
call npm.cmd run build:web
if errorlevel 1 (echo 构建失败 & pause & exit /b 1)

echo [2/3] 修正 shell 脚本换行...
powershell -NoProfile -Command ^
  "Get-ChildItem -Path 'deploy' -Filter '*.sh' -Recurse | ForEach-Object { $c = [IO.File]::ReadAllText($_.FullName) -replace \"`r`n\", \"`n\" -replace \"`r\", \"`n\"; [IO.File]::WriteAllText($_.FullName, $c) }"

echo [3/3] 生成 deploy-aliyun.zip ...
if exist deploy-aliyun.zip del deploy-aliyun.zip
powershell -NoProfile -Command ^
  "$root='%CD%'; $items=@('dist-web','server','deploy'); Compress-Archive -Path ($items | ForEach-Object { Join-Path $root $_ }) -DestinationPath (Join-Path $root 'deploy-aliyun.zip') -Force"

if not exist deploy-aliyun.zip (
  echo [失败] 未能创建 zip
  pause
  exit /b 1
)

echo.
echo [完成] deploy-aliyun.zip
echo 公网链接: http://101.201.233.40/meeting-scribe/
echo 下一步: 上传到服务器并执行 服务器安装命令.txt
pause
