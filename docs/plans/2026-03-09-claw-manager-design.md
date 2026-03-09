# Claw Manager — Design Document

**Date:** 2026-03-09
**Project:** claw-manager
**Status:** Approved

## Overview

A frontend dashboard for monitoring and managing a local OpenClaw gateway instance. The primary pain point is lack of visibility into what OpenClaw is doing: agent runs, channel health, chat sessions, and resource usage are all opaque. This app surfaces all of it in one place.

## Goals

- Real-time visibility into agent activity (tool calls, thinking, progress)
- Chat session management: view history + send messages
- Channel health monitoring
- Cron job listing
- Usage/cost tracking
- Simple config (gateway URL + token)

## Non-Goals

- Multi-gateway management (single local gateway only)
- Mobile app
- Backend proxy / token hiding
- Full config editor for openclaw (read-only or minimal config)

## Architecture

### Connection Model

- **Single persistent WebSocket** to `ws://localhost:18789`
- On connect: send `connect` method with auth token
- Real-time data (agent events, logs) flows through WebSocket
- One-off queries (sessions list, usage, cron) use HTTP `POST /__openclaw/rpc`
- Connection config (URL + token) stored in `localStorage`

### Tech Stack

| Layer | Choice |
|---|---|
| Framework | React 18 + Vite + TypeScript |
| Styling | TailwindCSS |
| State | Zustand (global: connection, channels, agent runs, logs) |
| Server state | React Query (sessions, usage, cron, models) |
| Charts | Recharts |
| WebSocket | Native browser WebSocket API |

### State Architecture

```
GatewayStore (Zustand)
├── connection: { status, url, token }
├── channels: ChannelStatus[]
├── agentRuns: AgentRun[]        ← streamed via WS
├── logBuffer: LogLine[]         ← rolling 500 lines
└── activeSessionId: string | null
```

React Query handles:
- `sessions.list` + `sessions.preview`
- `usage.status` + `usage.cost`
- `cron.list`
- `models.list`

## Dashboard Sections

### 1. Overview
At-a-glance status: gateway connection indicator, active channels count, running agent count, today's cost estimate. Acts as a health check home screen.

### 2. Agent Activity (实时监控)
Live feed of agent runs streamed via WebSocket. Each run shows:
- Status: thinking / tool call / complete / error
- Tool calls: name, args, result (collapsible)
- Token count, duration
- Running runs pulse; completed show summary
- Scrollable history of recent runs

### 3. Chat Sessions (会话)
Split-pane layout:
- **Left:** session list sorted by last activity, with search filter
- **Right:** full conversation transcript — messages, inline tool calls, timestamps
- **Bottom:** compose box to send messages into the selected session
- New session creation supported

API methods used: `sessions.list`, `sessions.preview`, `sessions.patch`, `chat` (send)

### 4. Channels (频道状态)
Table of all configured channels with:
- Connection status (connected / disconnected / error)
- Last message timestamp
- Error details if unhealthy
- Logout button per channel

API method: `channels.status`

### 5. Cron & Schedules (定时任务)
List of cron jobs with:
- Schedule expression
- Last run time + status
- Next run time

API method: `cron.list` (+ `cron.run` if available)

### 6. Usage & Cost (用量统计)
- Daily token usage bar chart
- Cost by model breakdown
- Cost over time line chart

API methods: `usage.status`, `usage.cost`

### 7. Settings (设置)
- Gateway URL input (default: `localhost:18789`)
- Auth token input (masked)
- Connection test button
- Persisted to localStorage

## Project Structure

```
claw-manager/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── store/
│   │   └── gateway.ts           # Zustand store
│   ├── lib/
│   │   ├── ws.ts                # WebSocket client
│   │   └── rpc.ts               # HTTP RPC client
│   ├── views/
│   │   ├── Overview.tsx
│   │   ├── AgentActivity.tsx
│   │   ├── ChatSessions.tsx
│   │   ├── Channels.tsx
│   │   ├── Cron.tsx
│   │   ├── Usage.tsx
│   │   └── Settings.tsx
│   ├── components/
│   │   ├── Sidebar.tsx
│   │   ├── ConnectionStatus.tsx
│   │   ├── AgentRunCard.tsx
│   │   ├── SessionList.tsx
│   │   ├── ChatTranscript.tsx
│   │   └── ComposeBox.tsx
│   └── types/
│       └── openclaw.ts          # API types
├── index.html
├── vite.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

## OpenClaw API Reference (Key Methods)

| Method | Transport | Purpose |
|---|---|---|
| `connect` | WS | Auth + establish session |
| `channels.status` | WS/HTTP | Channel health |
| `sessions.list` | HTTP | List conversations |
| `sessions.preview` | HTTP | Get transcript |
| `chat` | WS | Send message, stream response |
| `logs.tail` | WS | Stream log lines |
| `usage.status` | HTTP | Token usage |
| `usage.cost` | HTTP | Cost breakdown |
| `cron.list` | HTTP | Scheduled tasks |
| `agents.list` | HTTP | Agent definitions |
| `health` | HTTP | Gateway health |

## Error Handling

- WebSocket disconnect: auto-reconnect with exponential backoff (1s, 2s, 4s, max 30s)
- Auth failure: redirect to Settings with error message
- API errors: inline error state per section (no full-page errors)
- Gateway unreachable on first load: show setup screen

## Out of Scope (v1)

- Log viewer (full `logs.tail` stream) — add in v2
- Exec approval UI — add in v2
- Skills management — add in v2
- Dark/light theme toggle — default dark
