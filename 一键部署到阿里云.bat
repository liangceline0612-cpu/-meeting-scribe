@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "SERVER=101.201.233.40"
set "USER=root"

echo.
echo ========================================
echo   AI课代表 — 一键部署到阿里云
echo ========================================
echo.
echo 服务器: %SERVER%
echo 部署后公网链接:
echo   http://%SERVER%/meeting-scribe/
echo   http://lxling.top/meeting-scribe/
echo.

where ssh >nul 2>&1
if errorlevel 1 (
  echo [提示] 未检测到 ssh 命令，请用 Workbench 手动部署：
  echo   1. 双击 部署到阿里云.bat 生成 zip
  echo   2. Workbench 上传到 /root/
  echo   3. 执行 服务器安装命令.txt 里的命令
  pause
  exit /b 1
)

echo [1/3] 打包...
call "%~dp0部署到阿里云.bat"
if not exist deploy-aliyun.zip exit /b 1

echo.
echo [2/3] 上传 deploy-aliyun.zip（接下来会提示输入服务器 root 密码）...
scp -o StrictHostKeyChecking=accept-new deploy-aliyun.zip %USER%@%SERVER%:/root/
if errorlevel 1 (
  echo.
  echo 上传失败。可改用 Workbench 网页上传 zip 到 /root/ 后，只执行第 3 步。
  goto manual
)

echo.
echo [3/3] 远程安装（再次输入 root 密码）...
ssh -o StrictHostKeyChecking=accept-new %USER%@%SERVER% "cd /root && apt-get update -qq && apt-get install -y unzip >/dev/null 2>&1; unzip -o deploy-aliyun.zip -d meeting-scribe; cd meeting-scribe && sed -i 's/\r$//' deploy/aliyun/install-101.201.233.40.sh && chmod +x deploy/aliyun/install-101.201.233.40.sh && bash deploy/aliyun/install-101.201.233.40.sh"

if errorlevel 1 goto manual

echo.
echo ========================================
echo   部署完成！可分享的链接：
echo.
echo   http://%SERVER%/meeting-scribe/
echo.
echo   域名解析后：
echo   http://lxling.top/meeting-scribe/
echo ========================================
echo.
echo 链接已复制到剪贴板。
powershell -NoProfile -Command "Set-Clipboard -Value 'http://%SERVER%/meeting-scribe/'"
pause
exit /b 0

:manual
echo.
echo --- 手动安装（Workbench 终端粘贴）---
type "%~dp0服务器安装命令.txt"
echo.
powershell -NoProfile -Command "Set-Clipboard -Value (Get-Content -Raw '%~dp0服务器安装命令.txt')"
echo 安装命令已复制到剪贴板。
pause
exit /b 1
