# ClawPilot

[English](#english) | [中文](#中文)

---

## English

A management dashboard for the local [OpenClaw](https://github.com/anthropics/openclaw) gateway, providing a convenient interface to view and handle OpenClaw messages and manage Agents locally.

### Features

- Real-time Agent run status and activity monitoring
- Browse and manage Chat Sessions
- Monitor Channel health status
- View token usage and model cost breakdowns
- Manage Cron scheduled tasks
- Workspace file management (SOUL.md, USER.md, etc.)

### Quick Start

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173, enter your auth token in Settings to connect to the local gateway.

### Tech Stack

React 19 · Vite 7 · TypeScript · TailwindCSS v4 · Zustand · React Query · Hono

---

## 中文

本地 [OpenClaw](https://github.com/anthropics/openclaw) 网关的管理面板，方便在本地查看和处理 OpenClaw 的消息、管理 Agents。

### 主要功能

- 实时查看 Agent 运行状态和活动
- 管理和浏览 Chat Sessions
- 监控 Channel 健康状态
- 查看 Token 用量和模型成本
- 管理 Cron 定时任务
- Workspace 文件管理（SOUL.md、USER.md 等）

### 快速开始

```bash
pnpm install
pnpm dev
```

打开 http://localhost:5173，在 Settings 中输入 auth token 即可连接本地网关。

### 技术栈

React 19 · Vite 7 · TypeScript · TailwindCSS v4 · Zustand · React Query · Hono
