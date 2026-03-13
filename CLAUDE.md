# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Claw Manager is a full-stack dashboard for monitoring and managing a local OpenClaw gateway. It provides real-time visibility into agents, chat sessions, channels, usage metrics, and workspace management.

**Stack:** React 19 + Vite 7 + TypeScript + TailwindCSS v4 + Zustand + React Query + Hono (backend)

## Commands

```bash
pnpm dev              # Start both backend (port 3100) + frontend (port 5173) concurrently
pnpm dev:web          # Frontend only (Vite dev server with HMR)
pnpm dev:server       # Backend only (tsx watch with live reload)
pnpm build            # tsc -b && vite build (compiles all TS projects, then bundles frontend)
pnpm build:server     # Backend only: tsc -p server/tsconfig.json → dist-server/
pnpm lint             # eslint .
pnpm preview          # Preview production build
```

## Architecture

### Frontend (`src/`)
- **Router:** React Router v7 with nested routes. Agent workspace uses outlet pattern (`/agents/:agentId` → Sessions/Activity/Settings sub-routes).
- **State:** Zustand store (`src/store/gateway.ts`) persists gateway config (URL, token) to localStorage. Tracks connection status, channel statuses, and agent runs (rolling last 50).
- **Server state:** React Query with 30s staleTime, 1 retry. Hooks in `src/hooks/` wrap API calls.
- **Real-time:** SSEProvider (`src/lib/SSEProvider.tsx`) connects to `/api/runtime/stream` for Server-Sent Events. Normalizes both legacy (`agent.thinking`, `agent.tool_call`) and new event shapes into common AgentRun model, dispatches to Zustand.
- **API layer:** `api()` and `intent()` helpers in `src/lib/api.ts` handle REST calls. File uploads use XHR with progress callbacks.
- **Styling:** TailwindCSS v4 with `@theme` custom properties. Custom component classes in `src/index.css` (`.panel-card`, `.metric-card`, `.soft-btn`, `.glass-surface`). Font: DM Sans + Plus Jakarta Sans. Red accent (#dc2626).

### Backend (`server/`)
- **Framework:** Hono with logger + CORS middleware. Runs on port 3100 (configurable via `PORT` env var).
- **Gateway connection:** `server/gateway/ws-adapter.ts` — WebSocket RPC client connecting to OpenClaw gateway (default `ws://localhost:18789`). Request/response pattern with 30s timeout, auto-reconnect with exponential backoff (1s → 15s max). Authenticates via `connect.challenge`.
- **Config:** Reads `~/.openclaw/openclaw.json` for gateway port, token, agent list, workspace root. Env overrides: `GATEWAY_URL`, `GATEWAY_TOKEN`, `WORKSPACE_ROOT`, `PORT`.
- **Route groups:**
  - `/api/runtime/*` — status, channels, sessions, transcript, usage, cron, models, SSE stream
  - `/api/intents/*` — forwards calls to gateway (allowlist-gated via `server/gateway/allowlist.ts`)
  - `/api/workspace/*` — agent discovery, workspace file I/O (SOUL.md, USER.md, etc.), skills, memory
  - `/api/runtime/uploads/*` — in-memory file upload store with progress tracking
- **SSE broadcast:** `server/routes/stream.ts` pushes gateway events + status changes to all connected browser clients with 30s keep-alive pings.

### Shared Types (`src/types/openclaw.ts`)
Single source of truth for both frontend type usage: Session, SessionMessage (with content blocks: text, thinking, toolCall, toolResult, attachment), AgentRun, AgentRunEvent, ChannelStatus, CronJob, UsageSummary, Agent/AgentDetail.

### Data Flow
Browser → Vite proxy (`/api` → localhost:3100) → Hono routes → GatewayWsClient (WebSocket RPC) → OpenClaw gateway. Real-time events flow back via gateway WebSocket → EventBus → SSE stream → SSEProvider → Zustand store.

## TypeScript Configuration

Composite project references in root `tsconfig.json`:
- `tsconfig.app.json` — frontend (ES2022, bundler module, JSX React)
- `tsconfig.node.json` — Vite/node config
- `server/tsconfig.json` — backend (ES2022, NodeNext modules, outputs to `dist-server/`)

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_BACKEND_URL` | `http://localhost:3100` | Backend URL for frontend |
| `GATEWAY_URL` | `ws://localhost:18789` | WebSocket URL to OpenClaw gateway |
| `GATEWAY_TOKEN` | from openclaw.json | Gateway auth token |
| `WORKSPACE_ROOT` | `~/.openclaw/workspace` | Agent workspace directory |
| `PORT` | `3100` | Backend server port |
