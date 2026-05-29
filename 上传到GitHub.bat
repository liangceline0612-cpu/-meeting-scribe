@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo ========================================
echo   上传 AI课代表到 GitHub
echo ========================================
echo.

where git >nul 2>&1 || (echo 请先安装 Git: https://git-scm.com/download/win & pause & exit /b 1)

git config user.name >nul 2>&1
if errorlevel 1 (
  echo.
  echo 请先配置 Git 身份（只需设置一次）:
  echo   git config --global user.name "你的名字"
  echo   git config --global user.email "你的GitHub邮箱"
  pause
  exit /b 1
)

if not exist .git (
  echo [1] 初始化 Git...
  git init
  git branch -M main
) else (
  echo [1] 已有 Git 仓库
)

echo [2] 添加并提交文件...
git add -A
git status --short
echo.
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "feat: AI课代表 — 系统音频转写与 AI 笔记"
) else (
  echo 没有新的改动需要提交
)

echo.
echo [3] 设置远程仓库并推送
set "REPO_URL=https://github.com/liangceline0612-cpu/meeting-scribe.git"
echo 默认仓库: %REPO_URL%
set /p REPO_OVERRIDE=若使用其他仓库请粘贴地址后回车，否则直接回车: 
if not "%REPO_OVERRIDE%"=="" set "REPO_URL=%REPO_OVERRIDE%"

git remote get-url origin >nul 2>&1
if errorlevel 1 (
  git remote add origin "%REPO_URL%"
) else (
  git remote set-url origin "%REPO_URL%"
)

echo.
echo 正在推送到 GitHub...
git push -u origin main
if errorlevel 1 (
  echo.
  echo 推送失败。请先在 GitHub 新建空仓库 meeting-scribe（不要勾选 README）
  pause
  exit /b 1
)

echo.
echo [完成] 代码已推送到 %REPO_URL%
echo 下一步：运行 build-dist.ps1 打包，再按 发布安装包说明.txt 上传 Release
pause
