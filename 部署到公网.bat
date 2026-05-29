@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo ========================================
echo   AI课代表 — 部署介绍页到 Vercel
echo ========================================
echo.
where npm >nul 2>&1 || (echo 请先安装 Node.js & pause & exit /b 1)

echo 说明：AI课代表是 Windows 桌面软件，公网链接为产品介绍与下载页。
echo       访客打开链接后可下载安装包，无需你的电脑在线。
echo.

echo Step 1: 部署到 Vercel（首次可能需在浏览器登录）...
call npx.cmd vercel --prod
if errorlevel 1 (
  echo.
  echo 若未安装 Vercel CLI，请执行:
  echo   npm install -g vercel
  echo   vercel login
  echo 然后重新运行本脚本。
  pause
  exit /b 1
)

echo.
echo [完成] 复制终端中的 https://....vercel.app 链接即可分享。
echo 详细说明见 公网部署说明.txt
echo.
echo 提示：若下载按钮无效，请先在 GitHub 发布安装包（见 发布安装包说明.txt）
pause
