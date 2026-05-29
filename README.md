# Meeting Scribe

会议/视频记录桌面工具：收听电脑系统音频、Azure 实时转写、第三方大模型生成摘要与会议纪要。

## 功能

- 捕获 Windows 系统播放声音（会议、视频等），无需麦克风
- Azure Speech 流式实时转写
- OpenAI 兼容 API 生成摘要与结构化纪要
- 本地历史会话与 Markdown 导出

## 环境要求

- Windows 10 20H2 或更高
- Node.js 18+ 与 npm

### 免注册方案（推荐）

- **转写**：设置里选「本地 Whisper」，无需 Azure
- **纪要**：安装 [Ollama](https://ollama.com/)，执行 `ollama pull qwen2.5:7b`，设置里点「一键 Ollama」

### 云端方案（可选）

- [Azure Speech](https://azure.microsoft.com/products/ai-services/speech-to-text) 订阅密钥
- 或 DeepSeek / OpenAI 等兼容 API

## 安装与运行

```bash
cd meeting-scribe
npm install
npm run dev
```

## 配置

### 免费本机（无需密钥）

1. 安装 [Ollama](https://ollama.com/)，终端执行：`ollama pull qwen2.5:7b`
2. 打开应用 **设置**
3. 转写方式选 **本地 Whisper**
4. 点击 **一键填入 Ollama**，保存并测试

### 云端（可选）

1. 转写选 Azure 并填写密钥，或大模型填 DeepSeek / OpenAI 地址与 Key
2. 测试连接后保存

## 打包

```bash
npm run dist:win
```

安装包输出在 `release/` 目录。

## 使用说明

1. 在 **录制** 页点击「开始收听」
2. 若出现系统共享提示，请允许并勾选 **共享系统音频**
3. 播放会议或视频，转写将实时显示
4. 停止后可生成摘要/纪要，或在 **历史** 页查看与导出

## 隐私

API Key 仅加密存储在本机 `userData`；音频直传 Azure，不经本应用服务器。

## 分享给别人（公网链接）

AI课代表是 **Windows 桌面应用**。公网链接为 **介绍页 + 下载入口**（与 AI 求职助手同一套阿里云流程）。

1. 双击 **`部署到阿里云.bat`** → **`上传到101.201.233.40.bat`**
2. 在服务器执行 **`服务器安装命令.txt`** 中的命令
3. 分享：`http://101.201.233.40/meeting-scribe/`（或域名 `/meeting-scribe/`）
4. 运行 **`build-dist.ps1`**，按 **`发布安装包说明.txt`** 上传 GitHub Releases

详见 **`阿里云部署说明.txt`**、**`公网部署说明.txt`**。
