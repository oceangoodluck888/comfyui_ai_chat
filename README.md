# ComfyUI AI Chat

一个零额外 Python 依赖的 **ComfyUI 原生侧边栏 AI 对话插件**。直接在 ComfyUI 原生画布右侧通过自然语言查看、搭建、修改、连线和提交执行任意节点（兼容所有自定义插件与子图节点）。

## 核心特性

- **原生画布直接操控**：实时读取当前画布拓扑与参数，支持扫描本地模型、搜索自定义节点、添加/修改/删除/连接节点、加载模板工作流、一键提交生图或中断任务。
- **所有节点 `#ID` 点击直达**：回复中的所有 `#节点ID` 均可点击直接跳转并高亮选中画布中的对应节点（兼容主画布与 Subgraph 子图）。
- **多引擎订阅 & API 双模式**：
  - **Antigravity (`agy`)**：默认使用官方 `agy acp` 协议（沿用本机终端登录，支持实时思考流、实时打字机输出、模型拉取与中止生成），旧版自动回退 `stream-json` 常驻进程。
  - **Codex / Claude / Gemini CLI**：支持本地订阅 CLI 流式调用与推理强度（Effort）配置。
  - **OpenAI 兼容 / Anthropic API / 本地 Ollama**：支持流式思考与正文输出、一键拉取接口模型列表。
- **IDE 级对话体验**：
  - 实时展开 `工作中 · X.Xs` 思考流与画布步骤，完成后自动折叠为 `工作了 X 秒 >`。
  - 虚线 `产出 N` 卡片自动汇总本轮新增/修改的节点与工作流，点击直达节点。
  - 底部快捷弹层直接切换引擎、拉取/点选模型、调整推理强度；内置上下文占用圆环（`%` + 一键 `/compact` 压缩）与实时 `tok/s` 速率统计。
  - 支持 `@` 引用画布节点、`/` 内置命令、`;` 快捷提示词、`Ctrl+F` 会话内查找、书签筛选与对话分支（Fork）。

## 安装方式

无需 `pip install` 任何第三方依赖（仅使用 Python 标准库及 ComfyUI 自带的 `aiohttp`）：

```bash
cd ComfyUI/custom_nodes
git clone <你的仓库地址> comfyui_ai_chat
```

重启 ComfyUI 后，在控制台看到：

```text
[ComfyUI AI Chat] 原生 ComfyUI 对话插件已注册 (/comfyui_ai_chat/*)
```

打开 ComfyUI 网页，点击右下角 **`✦ AI 助手`** 或按快捷键 **`Ctrl + Shift + A`** 即可展开侧边栏。

## 快捷指令

| 触发符 | 说明 |
| :--- | :--- |
| `/` | 内置命令：`/models`（扫描本地模型）、`/txt2img`（搭建文生图）、`/explain`（分析当前画布）、`/run`（提交生图）、`/compact`（压缩上下文） |
| `@` | 实时检索并引用当前画布上的节点（如 `#105`） |
| `;` | 快捷提示词宏：`;hd`（高清放大）、`;fix`（排查报错）、`;opt`（优化提示词与采样） |
| `Ctrl+Shift+A` | 展开 / 收起 AI 侧边栏 |
| `Ctrl+F` | 在当前对话内查找关键词 |

## 隐私与安全说明

- 插件运行时的个人配置（含 API Key、本地代理地址、模型缓存）全部保存在 `data/` 目录（`data/config.json`、`data/models_cache.json`）。
- `.gitignore` 已默认忽略 `data/`、`.env*`、日志及缓存文件。推送代码前请使用 `git status` 确认未包含 `data/` 或任何私钥。
- 本地订阅模式严格通过官方 CLI / ACP 协议调用，不提取或存储第三方 OAuth Token。

## License

[MIT](./LICENSE)
