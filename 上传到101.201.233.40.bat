@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo ========================================
echo   上传 AI课代表 到 101.201.233.40
echo ========================================
echo.

if not exist deploy-aliyun.zip (
  echo 正在打包...
  call 部署到阿里云.bat
)

echo.
echo 请选择上传方式:
echo.
echo [方式1 - 推荐] 阿里云 Workbench 网页上传
echo   1. 打开 https://swas.console.aliyun.com
echo   2. 实例 -^> 远程连接 / Workbench
echo   3. 上传 deploy-aliyun.zip 到 /root/
echo   4. 在终端执行 服务器安装命令.txt 里的命令
echo.
echo [方式2] 本机 scp（需 root 密码）
echo   scp deploy-aliyun.zip root@101.201.233.40:/root/
echo.
echo 压缩包: %CD%\deploy-aliyun.zip
echo.
echo 安装后公网链接:
echo   http://101.201.233.40/meeting-scribe/
echo.
pause
