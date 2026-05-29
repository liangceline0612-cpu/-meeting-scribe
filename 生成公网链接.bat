@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "LINK=http://101.201.233.40/meeting-scribe/"

echo.
echo ========================================
echo   AI课代表 — 公网分享链接
echo ========================================
echo.
echo 部署完成后，把下面链接发给别人：
echo.
echo   %LINK%
echo.
echo 域名 lxling.top 解析后也可用：
echo   http://lxling.top/meeting-scribe/
echo.
echo ----------------------------------------
echo 若链接打开仍是「求职助手」页面，说明尚未部署课代表。
echo 请双击运行：一键部署到阿里云.bat
echo ----------------------------------------
echo.

powershell -NoProfile -Command "Set-Clipboard -Value '%LINK%'"
echo 主链接已复制到剪贴板。
echo.
choice /C YN /M "是否现在执行一键部署到阿里云"
if errorlevel 2 goto end
call "%~dp0一键部署到阿里云.bat"
goto end

:end
pause
