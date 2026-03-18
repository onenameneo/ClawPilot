# ClawPilot

[English](#english) | [中文](#中文)

---

## English

A management dashboard for the local [OpenClaw](https://github.com/anthropics/openclaw) gateway, providing a convenient interface to view and handle OpenClaw messages and manage Agents locally.

### Overview

ClawPilot is a local control panel for OpenClaw. It is designed for day-to-day operator workflows rather than raw protocol debugging, so the UI focuses on the things you actually need to see:

- Agent list, workspace entry points, and session navigation
- Real-time chat transcripts and Agent activity timelines
- Cron task visibility with in-app completion notifications
- Channel, gateway, and system health status
- Usage, latency, token, and model cost aggregation

### Screenshot

![ClawPilot dashboard screenshot](pic/screenshot-20260318-234932.png)

### Features

- Real-time Agent run status and activity monitoring
- Browse and manage Chat Sessions
- Draft and main-session targeting for Agent conversations
- Monitor Channel health status
- View token usage, latency, and model cost breakdowns
- Manage Cron scheduled tasks and receive completion notifications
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

### 项目概览

ClawPilot 更像一个给日常操作使用的本地控制台，而不是单纯的网关调试页。它把 OpenClaw 运行过程中最常用的信息集中到一个界面里，方便你快速处理和观察：

- Agent 列表、Workspace 入口与会话导航
- 实时聊天记录与 Agent Activity 追踪
- Cron 定时任务查看，以及站内完成通知
- Channel、网关与系统健康状态监控
- Token、延迟、模型成本等使用数据聚合

### 项目截图

![ClawPilot 项目截图](pic/screenshot-20260318-234932.png)

### 主要功能

- 实时查看 Agent 运行状态和活动
- 管理和浏览 Chat Sessions
- 支持 Agent 会话主会话与草稿目标切换
- 监控 Channel 健康状态
- 查看 Token 用量、延迟和模型成本
- 管理 Cron 定时任务，并接收执行完成通知
- Workspace 文件管理（SOUL.md、USER.md 等）

### 快速开始

```bash
pnpm install
pnpm dev
```

打开 http://localhost:5173，在 Settings 中输入 auth token 即可连接本地网关。

### 技术栈

React 19 · Vite 7 · TypeScript · TailwindCSS v4 · Zustand · React Query · Hono
