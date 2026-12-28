# SlideCraft

**零依赖 AI PPT 技能与原生 OOXML 引擎。**  
用一份结构化 `deck.json`（或已有 `.pptx`），一键生成原生可编辑 **PowerPoint (`.pptx`)**、单文件交互 **HTML (`.html`)**、无边距高清 **PDF (`.pdf`)**，以及供 Agent 视觉自检的整套 **联系表预览图 (`.png`)** —— **零 npm 依赖、无需 Python、无需 FFmpeg**。

[English README](./README.md)

---

## 通过 `npx` 一键安装 Skill

### 方式一：直接 `npx` 从 GitHub 安装（开箱即用）

```bash
# 自动检测本机已装的 Agent（~/.agents、Claude Code、Codex、Cursor、Windsurf、OpenCode、Antigravity）并全局安装
npx github:dboy1981/slidecraft

# 仅安装到当前项目目录（./.agents/skills/slidecraft）
npx github:dboy1981/slidecraft --project

# 指定目标 Agent 或自定义目录
npx github:dboy1981/slidecraft --agent claude,codex
npx github:dboy1981/slidecraft --dir ./my-skills
```

### 方式二：通过 `skills` CLI 安装

```bash
npx skills add dboy1981/slidecraft
```

安装完成后，直接让你的 AI Agent 帮你做 PPT（例如：「帮我做一份 10 页的年度述职 PPT，用轻松的手账风格」），Agent 会自动按设计规范编写 `deck.json`、生成联系表预览图自检排版，再交付可编辑 `.pptx` / `.html` / `.pdf`。

---

## 核心特性

- **零依赖纯 OOXML 引擎**：完全基于 Node.js 内置模块实现 `.pptx` 读写，告别 Python 环境缺失、`pptxgenjs` 报错和 FFmpeg 安装门槛。
- **反“AI 味”设计系统**：内置 9 套精调视觉主题（商务 `business`、科技 `tech`、杂志 `editorial`、影院 `cinema`、现代 SaaS `mint_modern`、品牌 `terracotta`，以及非企业手账风 `diary` / `matcha_diary` / `pop_zine`）和 13 种高信息密度版式（`bento`、`hero_stat`、`two_col`、`metrics`、`bars`、`table`、`cards`、`timeline` 等）。
- **强制视觉自检闭环**：交付前先渲染整套幻灯片联系表 `preview.png`，由 Agent 亲眼核对溢出、留白、对比度与版式节奏，再导出最终成品。
- **跨平台 & 跨 Agent**：macOS / Windows / Linux 行为一致，完整兼容 Claude Code、Codex、Cursor、Windsurf、Antigravity、OpenCode、Cindy 等支持 Open Agent Skills 的客户端。
- **已有 `.pptx` 解析翻新**：支持把旧 `.pptx` 解析回 `deck.json` 并提取内嵌图片，方便重新排版升级。

---

## 直接通过命令行运行

```bash
# 查看 9 套主题与 13 种版式
npx github:dboy1981/slidecraft themes

# 导出示例 deck.json
npx github:dboy1981/slidecraft schema > deck.json

# 生成视觉自检联系表（调用本机 Chrome / Edge）
npx github:dboy1981/slidecraft preview deck.json -o preview.png

# 导出可编辑 .pptx / 交互 .html / 高清 .pdf
npx github:dboy1981/slidecraft render deck.json -o deck.pptx
npx github:dboy1981/slidecraft render deck.json -o deck.html
npx github:dboy1981/slidecraft render deck.json -o deck.pdf

# 解析已有 .pptx 为结构化 JSON
npx github:dboy1981/slidecraft inspect old.pptx -o extracted.json --extract-media ./media
```

### 查看状态与卸载

```bash
npx github:dboy1981/slidecraft status
npx github:dboy1981/slidecraft uninstall
```

---

## 环境要求

- **Node.js 20+**（`.pptx` / `.html` 生成与 `.pptx` 解析仅需 Node）
- **Chrome / Chromium / Microsoft Edge**（可选，仅在生成 `.png` 联系表预览和 `.pdf` 导出时需要；自动检测系统常见安装路径，也可用 `SLIDECRAFT_CHROME` 或 `CHROME_PATH` 指定）

---

## 本地测试

```bash
npm test
```

## License

MIT
