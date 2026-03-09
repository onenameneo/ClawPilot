# Claw Manager Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a React dashboard to monitor and manage a local OpenClaw gateway — real-time agent activity, chat sessions, channel health, cron jobs, and usage stats.

**Architecture:** Pure frontend SPA (React 18 + Vite + TS) connecting to OpenClaw gateway at `localhost:18789` via WebSocket (real-time streaming) and HTTP RPC (one-off queries). Zustand manages WebSocket-derived state; React Query handles HTTP fetches.

**Tech Stack:** React 18, Vite, TypeScript, TailwindCSS v4, Zustand, React Query (@tanstack/react-query), Recharts, native WebSocket API.

**Design doc:** `docs/plans/2026-03-09-claw-manager-design.md`

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `tailwind.config.ts`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/styles.css`

**Step 1: Scaffold with Vite**

```bash
cd /Users/neo/NeoLand/code/localCode/agent-learn/claw-manager
npm create vite@latest . -- --template react-ts
```

When prompted "Current directory is not empty. Remove existing files and continue?" — choose `y` (only `docs/` exists, it will be preserved as Vite only removes conflicting files — actually, safer: don't remove, just init manually).

Actually, run:
```bash
npm create vite@latest tmp-scaffold -- --template react-ts
cp tmp-scaffold/package.json .
cp tmp-scaffold/tsconfig.json .
cp tmp-scaffold/tsconfig.app.json .
cp tmp-scaffold/tsconfig.node.json .
cp tmp-scaffold/vite.config.ts .
cp tmp-scaffold/index.html .
cp -r tmp-scaffold/src .
cp tmp-scaffold/eslint.config.js . 2>/dev/null || true
rm -rf tmp-scaffold
```

**Step 2: Install dependencies**

```bash
npm install
npm install zustand @tanstack/react-query recharts
npm install -D tailwindcss @tailwindcss/vite
```

**Step 3: Configure Tailwind v4**

Edit `vite.config.ts`:
```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
})
```

Replace `src/index.css` (or `src/styles.css`) content with:
```css
@import "tailwindcss";
```

**Step 4: Clean up Vite boilerplate**

Replace `src/App.tsx` with minimal shell:
```tsx
export default function App() {
  return <div className="min-h-screen bg-gray-950 text-gray-100">Claw Manager</div>
}
```

Delete: `src/assets/react.svg`, `public/vite.svg`, `src/App.css`

**Step 5: Verify dev server starts**

```bash
npm run dev
```

Expected: Server running at `http://localhost:5173`, browser shows "Claw Manager" on dark background.

**Step 6: Commit**

```bash
git init
git add -A
git commit -m "feat: scaffold React + Vite + TS + Tailwind project"
```

---

## Task 2: OpenClaw Types

**Files:**
- Create: `src/types/openclaw.ts`

**Step 1: Write types based on openclaw API**

```ts
// src/types/openclaw.ts

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

// WebSocket RPC envelope
export interface WsRequest {
  id: string
  method: string
  params?: unknown
}

export interface WsResponse {
  id?: string
  method?: string  // for server-push events
  result?: unknown
  error?: { code: number; message: string }
}

// Channel
export interface ChannelStatus {
  id: string
  name: string
  type: string
  status: 'connected' | 'disconnected' | 'error' | 'unknown'
  lastMessageAt?: string
  error?: string
}

// Session
export interface Session {
  id: string
  label?: string
  lastMessageAt?: string
  messageCount?: number
  agentId?: string
}

export interface SessionMessage {
  id: string
  role: 'user' | 'assistant' | 'tool'
  content: string
  createdAt?: string
  toolName?: string
  toolArgs?: unknown
  toolResult?: unknown
}

export interface SessionTranscript {
  sessionId: string
  messages: SessionMessage[]
}

// Agent run (streamed events)
export type AgentRunStatus = 'running' | 'thinking' | 'tool_call' | 'complete' | 'error'

export interface AgentRun {
  id: string
  sessionId?: string
  status: AgentRunStatus
  startedAt: number
  endedAt?: number
  inputTokens?: number
  outputTokens?: number
  events: AgentRunEvent[]
}

export type AgentRunEvent =
  | { type: 'thinking'; text: string; ts: number }
  | { type: 'tool_call'; toolName: string; args: unknown; ts: number }
  | { type: 'tool_result'; toolName: string; result: unknown; ts: number }
  | { type: 'text'; text: string; ts: number }
  | { type: 'error'; message: string; ts: number }

// Cron
export interface CronJob {
  id: string
  schedule: string
  command: string
  lastRunAt?: string
  lastStatus?: 'ok' | 'error'
  nextRunAt?: string
}

// Usage
export interface UsageDay {
  date: string
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export interface UsageSummary {
  totalInputTokens: number
  totalOutputTokens: number
  totalCostUsd: number
  byModel: Record<string, { inputTokens: number; outputTokens: number; costUsd: number }>
  byDay: UsageDay[]
}

// Health
export interface GatewayHealth {
  ok: boolean
  version?: string
  uptime?: number
}
```

**Step 2: Commit**

```bash
git add src/types/
git commit -m "feat: add openclaw API types"
```

---

## Task 3: WebSocket Client

**Files:**
- Create: `src/lib/ws.ts`

**Step 1: Write the WS client**

```ts
// src/lib/ws.ts
import type { WsRequest, WsResponse } from '../types/openclaw'

type PendingRequest = {
  resolve: (result: unknown) => void
  reject: (err: Error) => void
}

type EventHandler = (method: string, params: unknown) => void

export class GatewayWsClient {
  private ws: WebSocket | null = null
  private pending = new Map<string, PendingRequest>()
  private eventHandlers: EventHandler[] = []
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectDelay = 1000
  private _status: 'disconnected' | 'connecting' | 'connected' | 'error' = 'disconnected'
  private onStatusChange?: (s: this['_status']) => void

  constructor(
    private url: string,
    private token: string,
    opts?: { onStatusChange?: (s: GatewayWsClient['_status']) => void }
  ) {
    this.onStatusChange = opts?.onStatusChange
  }

  get status() { return this._status }

  connect() {
    if (this.ws) return
    this.setStatus('connecting')
    const ws = new WebSocket(this.url)
    this.ws = ws

    ws.onopen = () => {
      this.reconnectDelay = 1000
      // Send connect handshake
      this.sendRaw({ id: 'connect', method: 'connect', params: { token: this.token } })
    }

    ws.onmessage = (ev) => {
      try {
        const msg: WsResponse = JSON.parse(ev.data)
        if (msg.id === 'connect') {
          this.setStatus('connected')
          return
        }
        if (msg.id && this.pending.has(msg.id)) {
          const p = this.pending.get(msg.id)!
          this.pending.delete(msg.id)
          if (msg.error) p.reject(new Error(msg.error.message))
          else p.resolve(msg.result)
          return
        }
        // Server-push event
        if (msg.method) {
          this.eventHandlers.forEach(h => h(msg.method!, msg.result))
        }
      } catch { /* ignore parse errors */ }
    }

    ws.onerror = () => {
      this.setStatus('error')
    }

    ws.onclose = () => {
      this.ws = null
      if (this._status !== 'disconnected') {
        this.setStatus('error')
        this.scheduleReconnect()
      }
    }
  }

  disconnect() {
    this.setStatus('disconnected')
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.ws?.close()
    this.ws = null
  }

  call<T = unknown>(method: string, params?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID()
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      this.sendRaw({ id, method, params })
    })
  }

  onEvent(handler: EventHandler) {
    this.eventHandlers.push(handler)
    return () => { this.eventHandlers = this.eventHandlers.filter(h => h !== handler) }
  }

  private sendRaw(msg: WsRequest) {
    this.ws?.send(JSON.stringify(msg))
  }

  private setStatus(s: this['_status']) {
    this._status = s
    this.onStatusChange?.(s)
  }

  private scheduleReconnect() {
    this.reconnectTimer = setTimeout(() => {
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000)
      this.connect()
    }, this.reconnectDelay)
  }
}
```

**Step 2: Commit**

```bash
git add src/lib/
git commit -m "feat: add WebSocket client with auto-reconnect"
```

---

## Task 4: HTTP RPC Client

**Files:**
- Create: `src/lib/rpc.ts`

**Step 1: Write the HTTP RPC client**

```ts
// src/lib/rpc.ts

export class GatewayRpcClient {
  constructor(private baseUrl: string, private token: string) {}

  async call<T = unknown>(method: string, params?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}/__openclaw/rpc`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.token}`,
      },
      body: JSON.stringify({ method, params }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    if (data.error) throw new Error(data.error.message)
    return data.result as T
  }
}
```

**Step 2: Commit**

```bash
git add src/lib/rpc.ts
git commit -m "feat: add HTTP RPC client"
```

---

## Task 5: Zustand Gateway Store

**Files:**
- Create: `src/store/gateway.ts`
- Create: `src/store/index.ts`

**Step 1: Write the store**

```ts
// src/store/gateway.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChannelStatus, AgentRun, ConnectionStatus } from '../types/openclaw'

interface GatewayConfig {
  url: string
  token: string
}

interface GatewayState {
  // Config
  config: GatewayConfig
  setConfig: (config: GatewayConfig) => void

  // Connection
  connectionStatus: ConnectionStatus
  setConnectionStatus: (s: ConnectionStatus) => void

  // Channels
  channels: ChannelStatus[]
  setChannels: (channels: ChannelStatus[]) => void

  // Agent runs (rolling last 50)
  agentRuns: AgentRun[]
  upsertAgentRun: (run: AgentRun) => void
  clearAgentRuns: () => void

  // Active session
  activeSessionId: string | null
  setActiveSessionId: (id: string | null) => void
}

export const useGatewayStore = create<GatewayState>()(
  persist(
    (set) => ({
      config: { url: 'http://localhost:18789', token: '' },
      setConfig: (config) => set({ config }),

      connectionStatus: 'disconnected',
      setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

      channels: [],
      setChannels: (channels) => set({ channels }),

      agentRuns: [],
      upsertAgentRun: (run) =>
        set((state) => {
          const idx = state.agentRuns.findIndex(r => r.id === run.id)
          if (idx >= 0) {
            const next = [...state.agentRuns]
            next[idx] = run
            return { agentRuns: next }
          }
          // Rolling window of 50
          const next = [run, ...state.agentRuns].slice(0, 50)
          return { agentRuns: next }
        }),
      clearAgentRuns: () => set({ agentRuns: [] }),

      activeSessionId: null,
      setActiveSessionId: (activeSessionId) => set({ activeSessionId }),
    }),
    {
      name: 'claw-manager-config',
      partialPersist: ['config'], // only persist config
    }
  )
)
```

Note: Zustand's `persist` with `partialPersist` may need adjustment depending on version. If unavailable, use:
```ts
      partialize: (state) => ({ config: state.config }),
```
instead of `partialPersist`.

**Step 2: Create store index**

```ts
// src/store/index.ts
export { useGatewayStore } from './gateway'
```

**Step 3: Commit**

```bash
git add src/store/
git commit -m "feat: add Zustand gateway store with config persistence"
```

---

## Task 6: Gateway Context Provider

**Files:**
- Create: `src/lib/GatewayProvider.tsx`

This component manages the WebSocket lifecycle and feeds data into the store.

**Step 1: Write the provider**

```tsx
// src/lib/GatewayProvider.tsx
import { useEffect, useRef } from 'react'
import { GatewayWsClient } from './ws'
import { useGatewayStore } from '../store'
import type { ChannelStatus } from '../types/openclaw'

export function GatewayProvider({ children }: { children: React.ReactNode }) {
  const { config, setConnectionStatus, setChannels } = useGatewayStore()
  const clientRef = useRef<GatewayWsClient | null>(null)

  useEffect(() => {
    if (!config.token) return

    const wsUrl = config.url.replace(/^http/, 'ws') + '/ws'
    const client = new GatewayWsClient(wsUrl, config.token, {
      onStatusChange: setConnectionStatus,
    })

    // Handle server-push events
    const unsub = client.onEvent((method, params) => {
      if (method === 'channels.status') {
        setChannels(params as ChannelStatus[])
      }
      // Agent run events handled in AgentActivity view
    })

    client.connect()
    clientRef.current = client

    return () => {
      unsub()
      client.disconnect()
      clientRef.current = null
    }
  }, [config.url, config.token])

  return <>{children}</>
}

// Hook to access the WS client imperatively (for sending messages)
export function useGatewayClient() {
  // We expose this via a module-level ref so views can call client.call()
  // See Task 7 for the pattern
}
```

Note: For imperative client access from views (sending chat messages), we'll use a module-level singleton pattern in Task 7.

**Step 2: Commit**

```bash
git add src/lib/GatewayProvider.tsx
git commit -m "feat: add GatewayProvider to manage WS lifecycle"
```

---

## Task 7: Client Singleton + React Query Setup

**Files:**
- Create: `src/lib/client.ts`
- Modify: `src/main.tsx`

**Step 1: Create client singleton**

```ts
// src/lib/client.ts
import { GatewayWsClient } from './ws'
import { GatewayRpcClient } from './rpc'

// Module-level singletons — recreated when config changes
let wsClient: GatewayWsClient | null = null
let rpcClient: GatewayRpcClient | null = null

export function initClients(url: string, token: string) {
  wsClient?.disconnect()
  const wsUrl = url.replace(/^http/, 'ws') + '/ws'
  wsClient = new GatewayWsClient(wsUrl, token)
  rpcClient = new GatewayRpcClient(url, token)
  return { wsClient, rpcClient }
}

export function getWsClient() { return wsClient }
export function getRpcClient() { return rpcClient }
```

**Step 2: Update main.tsx to add QueryClientProvider**

```tsx
// src/main.tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App.tsx'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
```

**Step 3: Commit**

```bash
git add src/lib/client.ts src/main.tsx
git commit -m "feat: add client singleton and React Query setup"
```

---

## Task 8: App Shell — Layout & Navigation

**Files:**
- Create: `src/components/Sidebar.tsx`
- Create: `src/components/ConnectionBadge.tsx`
- Modify: `src/App.tsx`

**Step 1: Write Sidebar**

```tsx
// src/components/Sidebar.tsx
import { NavLink } from 'react-router-dom'

const NAV = [
  { to: '/', label: 'Overview', icon: '⬡' },
  { to: '/activity', label: 'Agent Activity', icon: '⚡' },
  { to: '/sessions', label: 'Chat Sessions', icon: '💬' },
  { to: '/channels', label: 'Channels', icon: '📡' },
  { to: '/cron', label: 'Cron Jobs', icon: '🕐' },
  { to: '/usage', label: 'Usage', icon: '📊' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
]

export function Sidebar() {
  return (
    <nav className="w-52 bg-gray-900 border-r border-gray-800 flex flex-col py-4 shrink-0">
      <div className="px-4 mb-6">
        <span className="text-lg font-bold text-orange-400">🦞 Claw Manager</span>
      </div>
      <ul className="flex-1 space-y-1 px-2">
        {NAV.map(({ to, label, icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? 'bg-orange-500/20 text-orange-300'
                    : 'text-gray-400 hover:text-gray-100 hover:bg-gray-800'
                }`
              }
            >
              <span>{icon}</span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
```

Note: This uses `react-router-dom`. Install it: `npm install react-router-dom`.

**Step 2: Write ConnectionBadge**

```tsx
// src/components/ConnectionBadge.tsx
import { useGatewayStore } from '../store'

const STATUS_COLORS = {
  connected: 'bg-green-500',
  connecting: 'bg-yellow-500 animate-pulse',
  disconnected: 'bg-gray-500',
  error: 'bg-red-500',
}

const STATUS_LABELS = {
  connected: 'Connected',
  connecting: 'Connecting…',
  disconnected: 'Disconnected',
  error: 'Error',
}

export function ConnectionBadge() {
  const status = useGatewayStore(s => s.connectionStatus)
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-gray-400">
      <span className={`w-2 h-2 rounded-full ${STATUS_COLORS[status]}`} />
      {STATUS_LABELS[status]}
    </div>
  )
}
```

**Step 3: Install react-router-dom**

```bash
npm install react-router-dom
```

**Step 4: Wire up App.tsx**

```tsx
// src/App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Sidebar } from './components/Sidebar'
import { ConnectionBadge } from './components/ConnectionBadge'
import { GatewayProvider } from './lib/GatewayProvider'
import { Overview } from './views/Overview'
import { AgentActivity } from './views/AgentActivity'
import { ChatSessions } from './views/ChatSessions'
import { Channels } from './views/Channels'
import { Cron } from './views/Cron'
import { Usage } from './views/Usage'
import { Settings } from './views/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <GatewayProvider>
        <div className="flex h-screen bg-gray-950 text-gray-100 overflow-hidden">
          <div className="flex flex-col">
            <Sidebar />
            <ConnectionBadge />
          </div>
          <main className="flex-1 overflow-auto">
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/activity" element={<AgentActivity />} />
              <Route path="/sessions" element={<ChatSessions />} />
              <Route path="/channels" element={<Channels />} />
              <Route path="/cron" element={<Cron />} />
              <Route path="/usage" element={<Usage />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </main>
        </div>
      </GatewayProvider>
    </BrowserRouter>
  )
}
```

**Step 5: Create stub views (so import doesn't break)**

Create each file with a minimal export:
- `src/views/Overview.tsx` → `export function Overview() { return <div className="p-6">Overview</div> }`
- `src/views/AgentActivity.tsx` → same pattern
- `src/views/ChatSessions.tsx` → same
- `src/views/Channels.tsx` → same
- `src/views/Cron.tsx` → same
- `src/views/Usage.tsx` → same
- `src/views/Settings.tsx` → same

**Step 6: Verify app loads with sidebar**

```bash
npm run dev
```

Expected: Dark layout with sidebar showing all nav items, connection badge at bottom.

**Step 7: Commit**

```bash
git add src/
git commit -m "feat: add app shell with sidebar navigation and connection badge"
```

---

## Task 9: Settings View

**Files:**
- Modify: `src/views/Settings.tsx`

**Step 1: Write Settings view**

```tsx
// src/views/Settings.tsx
import { useState } from 'react'
import { useGatewayStore } from '../store'

export function Settings() {
  const { config, setConfig } = useGatewayStore()
  const [url, setUrl] = useState(config.url)
  const [token, setToken] = useState(config.token)
  const [saved, setSaved] = useState(false)

  const save = () => {
    setConfig({ url: url.trim(), token: token.trim() })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="p-8 max-w-lg">
      <h1 className="text-xl font-semibold mb-6">Settings</h1>
      <div className="space-y-4">
        <div>
          <label className="block text-sm text-gray-400 mb-1">Gateway URL</label>
          <input
            className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-orange-500"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="http://localhost:18789"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Auth Token</label>
          <input
            type="password"
            className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-orange-500"
            value={token}
            onChange={e => setToken(e.target.value)}
            placeholder="your-gateway-token"
          />
          <p className="text-xs text-gray-500 mt-1">
            Find this in your OpenClaw config or run <code className="text-orange-300">openclaw gateway --show-token</code>
          </p>
        </div>
        <button
          onClick={save}
          className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-md text-sm transition-colors"
        >
          {saved ? '✓ Saved' : 'Save & Connect'}
        </button>
      </div>
    </div>
  )
}
```

**Step 2: Update GatewayProvider to init clients on config change**

Modify `src/lib/GatewayProvider.tsx` — import `initClients` from `client.ts` and call it in the `useEffect` when config changes:

```tsx
import { initClients } from './client'

// inside useEffect:
const { wsClient, rpcClient } = initClients(config.url, config.token)
const wsUrl = config.url.replace(/^http/, 'ws') + '/ws'
// ... rest of connection logic using wsClient directly
```

Refactor GatewayProvider to use the singleton clients from `client.ts` instead of creating its own `GatewayWsClient` instance. The singleton pattern means views can call `getRpcClient()` directly.

**Step 3: Commit**

```bash
git add src/views/Settings.tsx src/lib/GatewayProvider.tsx
git commit -m "feat: add Settings view with config persistence"
```

---

## Task 10: Channels View

**Files:**
- Modify: `src/views/Channels.tsx`
- Create: `src/hooks/useChannels.ts`

**Step 1: Write useChannels hook**

```ts
// src/hooks/useChannels.ts
import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { ChannelStatus } from '../types/openclaw'

export function useChannels() {
  return useQuery({
    queryKey: ['channels'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected')
      return client.call<ChannelStatus[]>('channels.status')
    },
    refetchInterval: 15_000,
  })
}
```

**Step 2: Write Channels view**

```tsx
// src/views/Channels.tsx
import { useChannels } from '../hooks/useChannels'

const STATUS_COLORS: Record<string, string> = {
  connected: 'text-green-400',
  disconnected: 'text-gray-500',
  error: 'text-red-400',
  unknown: 'text-yellow-400',
}

export function Channels() {
  const { data: channels, isLoading, error, refetch } = useChannels()

  if (isLoading) return <div className="p-6 text-gray-400">Loading channels…</div>
  if (error) return <div className="p-6 text-red-400">Failed to load channels: {String(error)}</div>

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Channels</h1>
        <button
          onClick={() => refetch()}
          className="text-xs text-gray-400 hover:text-gray-200 border border-gray-700 rounded px-2 py-1"
        >
          Refresh
        </button>
      </div>

      {!channels?.length && (
        <p className="text-gray-500 text-sm">No channels configured.</p>
      )}

      <div className="space-y-2">
        {channels?.map(ch => (
          <div
            key={ch.id}
            className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 flex items-center gap-4"
          >
            <div className="flex-1">
              <div className="font-medium text-sm">{ch.name}</div>
              <div className="text-xs text-gray-500">{ch.type}</div>
            </div>
            <div className={`text-sm font-medium ${STATUS_COLORS[ch.status] ?? 'text-gray-400'}`}>
              {ch.status}
            </div>
            {ch.lastMessageAt && (
              <div className="text-xs text-gray-500">
                Last: {new Date(ch.lastMessageAt).toLocaleTimeString()}
              </div>
            )}
            {ch.error && (
              <div className="text-xs text-red-400 max-w-xs truncate" title={ch.error}>
                {ch.error}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add src/views/Channels.tsx src/hooks/
git commit -m "feat: add Channels view with status polling"
```

---

## Task 11: Cron View

**Files:**
- Modify: `src/views/Cron.tsx`
- Create: `src/hooks/useCron.ts`

**Step 1: Write useCron hook**

```ts
// src/hooks/useCron.ts
import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { CronJob } from '../types/openclaw'

export function useCron() {
  return useQuery({
    queryKey: ['cron'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected')
      return client.call<CronJob[]>('cron.list')
    },
    refetchInterval: 60_000,
  })
}
```

**Step 2: Write Cron view**

```tsx
// src/views/Cron.tsx
import { useCron } from '../hooks/useCron'

export function Cron() {
  const { data: jobs, isLoading, error } = useCron()

  if (isLoading) return <div className="p-6 text-gray-400">Loading cron jobs…</div>
  if (error) return <div className="p-6 text-red-400">Failed: {String(error)}</div>

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold mb-6">Cron Jobs</h1>
      {!jobs?.length && <p className="text-gray-500 text-sm">No cron jobs scheduled.</p>}
      <div className="space-y-2">
        {jobs?.map(job => (
          <div key={job.id} className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3">
            <div className="flex items-center gap-4">
              <code className="text-orange-300 text-sm font-mono">{job.schedule}</code>
              <span className="text-sm text-gray-200 flex-1">{job.command}</span>
              {job.lastStatus && (
                <span className={`text-xs ${job.lastStatus === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
                  {job.lastStatus}
                </span>
              )}
            </div>
            <div className="mt-1 flex gap-4 text-xs text-gray-500">
              {job.lastRunAt && <span>Last run: {new Date(job.lastRunAt).toLocaleString()}</span>}
              {job.nextRunAt && <span>Next: {new Date(job.nextRunAt).toLocaleString()}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add src/views/Cron.tsx src/hooks/useCron.ts
git commit -m "feat: add Cron view"
```

---

## Task 12: Usage View

**Files:**
- Modify: `src/views/Usage.tsx`
- Create: `src/hooks/useUsage.ts`

**Step 1: Write useUsage hook**

```ts
// src/hooks/useUsage.ts
import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { UsageSummary } from '../types/openclaw'

export function useUsage() {
  return useQuery({
    queryKey: ['usage'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected')
      const [status, cost] = await Promise.all([
        client.call('usage.status'),
        client.call('usage.cost'),
      ])
      // Merge into UsageSummary — shape depends on actual API response
      return { ...(status as object), ...(cost as object) } as UsageSummary
    },
    refetchInterval: 60_000,
  })
}
```

**Step 2: Write Usage view**

```tsx
// src/views/Usage.tsx
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useUsage } from '../hooks/useUsage'

export function Usage() {
  const { data, isLoading, error } = useUsage()

  if (isLoading) return <div className="p-6 text-gray-400">Loading usage…</div>
  if (error) return <div className="p-6 text-red-400">Failed: {String(error)}</div>

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-xl font-semibold">Usage & Cost</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="text-xs text-gray-500 mb-1">Total Input Tokens</div>
          <div className="text-2xl font-bold">{(data?.totalInputTokens ?? 0).toLocaleString()}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="text-xs text-gray-500 mb-1">Total Output Tokens</div>
          <div className="text-2xl font-bold">{(data?.totalOutputTokens ?? 0).toLocaleString()}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="text-xs text-gray-500 mb-1">Total Cost</div>
          <div className="text-2xl font-bold text-orange-400">
            ${(data?.totalCostUsd ?? 0).toFixed(4)}
          </div>
        </div>
      </div>

      {/* Daily usage chart */}
      {data?.byDay && data.byDay.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <h2 className="text-sm font-medium text-gray-300 mb-4">Daily Token Usage</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data.byDay}>
              <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 11 }} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#111827', border: '1px solid #374151' }}
                labelStyle={{ color: '#d1d5db' }}
              />
              <Bar dataKey="inputTokens" fill="#f97316" name="Input" />
              <Bar dataKey="outputTokens" fill="#fb923c" name="Output" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* By model breakdown */}
      {data?.byModel && Object.keys(data.byModel).length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <h2 className="text-sm font-medium text-gray-300 mb-3">By Model</h2>
          <div className="space-y-2">
            {Object.entries(data.byModel).map(([model, stats]) => (
              <div key={model} className="flex items-center gap-4 text-sm">
                <span className="text-gray-300 flex-1 font-mono text-xs">{model}</span>
                <span className="text-gray-400">{stats.inputTokens.toLocaleString()} in</span>
                <span className="text-gray-400">{stats.outputTokens.toLocaleString()} out</span>
                <span className="text-orange-400">${stats.costUsd.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add src/views/Usage.tsx src/hooks/useUsage.ts
git commit -m "feat: add Usage view with charts and model breakdown"
```

---

## Task 13: Agent Activity View (Real-time)

**Files:**
- Modify: `src/views/AgentActivity.tsx`
- Modify: `src/lib/GatewayProvider.tsx` — add agent event handling
- Create: `src/components/AgentRunCard.tsx`

**Step 1: Extend GatewayProvider to handle agent events**

In the `onEvent` handler in `GatewayProvider.tsx`, add agent event routing:

```tsx
const unsub = client.onEvent((method, params) => {
  if (method === 'channels.status') {
    setChannels(params as ChannelStatus[])
    return
  }
  // Agent events — these come as server-push during agent runs
  if (method.startsWith('agent.')) {
    const p = params as Record<string, unknown>
    const runId = p.runId as string
    if (!runId) return

    const existingRun = useGatewayStore.getState().agentRuns.find(r => r.id === runId)
    const base: AgentRun = existingRun ?? {
      id: runId,
      sessionId: p.sessionId as string | undefined,
      status: 'running',
      startedAt: Date.now(),
      events: [],
    }

    let updated: AgentRun = { ...base, events: [...base.events] }

    if (method === 'agent.thinking') {
      updated.status = 'thinking'
      updated.events.push({ type: 'thinking', text: p.text as string, ts: Date.now() })
    } else if (method === 'agent.tool_call') {
      updated.status = 'tool_call'
      updated.events.push({ type: 'tool_call', toolName: p.toolName as string, args: p.args, ts: Date.now() })
    } else if (method === 'agent.tool_result') {
      updated.events.push({ type: 'tool_result', toolName: p.toolName as string, result: p.result, ts: Date.now() })
    } else if (method === 'agent.text') {
      updated.events.push({ type: 'text', text: p.text as string, ts: Date.now() })
    } else if (method === 'agent.complete') {
      updated.status = 'complete'
      updated.endedAt = Date.now()
      updated.inputTokens = p.inputTokens as number | undefined
      updated.outputTokens = p.outputTokens as number | undefined
    } else if (method === 'agent.error') {
      updated.status = 'error'
      updated.endedAt = Date.now()
      updated.events.push({ type: 'error', message: p.message as string, ts: Date.now() })
    }

    useGatewayStore.getState().upsertAgentRun(updated)
  }
})
```

Import `AgentRun` from types and `useGatewayStore` from store in GatewayProvider.

**Step 2: Write AgentRunCard component**

```tsx
// src/components/AgentRunCard.tsx
import { useState } from 'react'
import type { AgentRun } from '../types/openclaw'

const STATUS_STYLES: Record<string, string> = {
  running: 'border-blue-600 bg-blue-950/20',
  thinking: 'border-purple-600 bg-purple-950/20 animate-pulse',
  tool_call: 'border-yellow-600 bg-yellow-950/20',
  complete: 'border-gray-700 bg-gray-900',
  error: 'border-red-700 bg-red-950/20',
}

const STATUS_BADGE: Record<string, string> = {
  running: 'bg-blue-500',
  thinking: 'bg-purple-500 animate-pulse',
  tool_call: 'bg-yellow-500',
  complete: 'bg-green-600',
  error: 'bg-red-600',
}

export function AgentRunCard({ run }: { run: AgentRun }) {
  const [expanded, setExpanded] = useState(run.status !== 'complete')
  const duration = run.endedAt ? `${((run.endedAt - run.startedAt) / 1000).toFixed(1)}s` : 'running…'

  return (
    <div className={`border rounded-lg p-3 mb-2 transition-all ${STATUS_STYLES[run.status]}`}>
      <button
        className="w-full flex items-center gap-3 text-left"
        onClick={() => setExpanded(e => !e)}
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_BADGE[run.status]}`} />
        <span className="font-mono text-xs text-gray-400 flex-1">{run.id.slice(0, 8)}…</span>
        <span className="text-xs text-gray-500">{duration}</span>
        {run.inputTokens && (
          <span className="text-xs text-gray-500">{run.inputTokens + (run.outputTokens ?? 0)} tok</span>
        )}
        <span className="text-gray-600 text-xs">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && (
        <div className="mt-3 space-y-1 ml-5">
          {run.events.map((ev, i) => (
            <div key={i} className="text-xs">
              {ev.type === 'thinking' && (
                <div className="text-purple-300 italic">{ev.text}</div>
              )}
              {ev.type === 'tool_call' && (
                <div className="text-yellow-300">
                  → <span className="font-mono">{ev.toolName}</span>
                  <pre className="text-gray-400 ml-4 whitespace-pre-wrap break-all">
                    {JSON.stringify(ev.args, null, 2)}
                  </pre>
                </div>
              )}
              {ev.type === 'tool_result' && (
                <div className="text-green-300 ml-4">
                  ← <span className="font-mono text-gray-400">{JSON.stringify(ev.result).slice(0, 200)}</span>
                </div>
              )}
              {ev.type === 'text' && (
                <div className="text-gray-200">{ev.text}</div>
              )}
              {ev.type === 'error' && (
                <div className="text-red-400">Error: {ev.message}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

**Step 3: Write AgentActivity view**

```tsx
// src/views/AgentActivity.tsx
import { useGatewayStore } from '../store'
import { AgentRunCard } from '../components/AgentRunCard'

export function AgentActivity() {
  const { agentRuns, clearAgentRuns } = useGatewayStore()

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Agent Activity</h1>
        <button
          onClick={clearAgentRuns}
          className="text-xs text-gray-400 hover:text-gray-200 border border-gray-700 rounded px-2 py-1"
        >
          Clear
        </button>
      </div>
      {agentRuns.length === 0 && (
        <p className="text-gray-500 text-sm">No agent runs yet. Activity will appear here in real-time.</p>
      )}
      {agentRuns.map(run => (
        <AgentRunCard key={run.id} run={run} />
      ))}
    </div>
  )
}
```

**Step 4: Commit**

```bash
git add src/views/AgentActivity.tsx src/components/AgentRunCard.tsx src/lib/GatewayProvider.tsx
git commit -m "feat: add real-time Agent Activity view"
```

---

## Task 14: Chat Sessions View

**Files:**
- Modify: `src/views/ChatSessions.tsx`
- Create: `src/hooks/useSessions.ts`
- Create: `src/components/SessionList.tsx`
- Create: `src/components/ChatTranscript.tsx`
- Create: `src/components/ComposeBox.tsx`

**Step 1: Write useSessions hook**

```ts
// src/hooks/useSessions.ts
import { useQuery } from '@tanstack/react-query'
import { getRpcClient } from '../lib/client'
import type { Session, SessionTranscript } from '../types/openclaw'

export function useSessions() {
  return useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client) throw new Error('Not connected')
      return client.call<Session[]>('sessions.list')
    },
    refetchInterval: 10_000,
  })
}

export function useSessionTranscript(sessionId: string | null) {
  return useQuery({
    queryKey: ['session', sessionId],
    queryFn: async () => {
      const client = getRpcClient()
      if (!client || !sessionId) throw new Error('Not connected')
      return client.call<SessionTranscript>('sessions.preview', { sessionId })
    },
    enabled: !!sessionId,
    refetchInterval: 5_000,
  })
}
```

**Step 2: Write SessionList component**

```tsx
// src/components/SessionList.tsx
import { useState } from 'react'
import type { Session } from '../types/openclaw'

interface Props {
  sessions: Session[]
  activeId: string | null
  onSelect: (id: string) => void
}

export function SessionList({ sessions, activeId, onSelect }: Props) {
  const [search, setSearch] = useState('')
  const filtered = sessions.filter(s =>
    (s.label ?? s.id).toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col h-full border-r border-gray-800 w-72 shrink-0">
      <div className="p-3 border-b border-gray-800">
        <input
          className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-sm placeholder-gray-600 focus:outline-none focus:border-orange-500"
          placeholder="Search sessions…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      <div className="flex-1 overflow-y-auto">
        {filtered.map(s => (
          <button
            key={s.id}
            onClick={() => onSelect(s.id)}
            className={`w-full text-left px-4 py-3 border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors ${
              activeId === s.id ? 'bg-orange-500/10 border-l-2 border-l-orange-500' : ''
            }`}
          >
            <div className="text-sm font-medium truncate">{s.label ?? s.id.slice(0, 16) + '…'}</div>
            {s.lastMessageAt && (
              <div className="text-xs text-gray-500 mt-0.5">
                {new Date(s.lastMessageAt).toLocaleString()}
              </div>
            )}
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-gray-500 text-sm p-4">No sessions found.</p>
        )}
      </div>
    </div>
  )
}
```

**Step 3: Write ChatTranscript component**

```tsx
// src/components/ChatTranscript.tsx
import type { SessionTranscript } from '../types/openclaw'

export function ChatTranscript({ transcript }: { transcript: SessionTranscript }) {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {transcript.messages.map(msg => (
        <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[70%] rounded-lg px-3 py-2 text-sm ${
              msg.role === 'user'
                ? 'bg-orange-500/20 text-orange-100'
                : msg.role === 'tool'
                ? 'bg-gray-800 text-gray-300 font-mono text-xs'
                : 'bg-gray-800 text-gray-100'
            }`}
          >
            {msg.role === 'tool' && (
              <div className="text-yellow-400 text-xs mb-1">Tool: {msg.toolName}</div>
            )}
            <div className="whitespace-pre-wrap break-words">{msg.content}</div>
            {msg.createdAt && (
              <div className="text-xs text-gray-500 mt-1 text-right">
                {new Date(msg.createdAt).toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
```

**Step 4: Write ComposeBox component**

```tsx
// src/components/ComposeBox.tsx
import { useState } from 'react'
import { getWsClient } from '../lib/client'

interface Props {
  sessionId: string
  onSent?: () => void
}

export function ComposeBox({ sessionId, onSent }: Props) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  const send = async () => {
    if (!text.trim() || sending) return
    const client = getWsClient()
    if (!client) return
    setSending(true)
    try {
      await client.call('chat', { sessionId, message: text.trim() })
      setText('')
      onSent?.()
    } catch (e) {
      console.error('Failed to send:', e)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="border-t border-gray-800 p-3 flex gap-2">
      <textarea
        className="flex-1 bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:border-orange-500"
        rows={2}
        placeholder="Send a message…"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            send()
          }
        }}
        disabled={sending}
      />
      <button
        onClick={send}
        disabled={!text.trim() || sending}
        className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white px-4 rounded-md text-sm transition-colors self-end pb-2 pt-2"
      >
        Send
      </button>
    </div>
  )
}
```

**Step 5: Wire up ChatSessions view**

```tsx
// src/views/ChatSessions.tsx
import { useQueryClient } from '@tanstack/react-query'
import { useGatewayStore } from '../store'
import { useSessions, useSessionTranscript } from '../hooks/useSessions'
import { SessionList } from '../components/SessionList'
import { ChatTranscript } from '../components/ChatTranscript'
import { ComposeBox } from '../components/ComposeBox'

export function ChatSessions() {
  const { activeSessionId, setActiveSessionId } = useGatewayStore()
  const { data: sessions = [], isLoading } = useSessions()
  const { data: transcript } = useSessionTranscript(activeSessionId)
  const qc = useQueryClient()

  if (isLoading) return <div className="p-6 text-gray-400">Loading sessions…</div>

  return (
    <div className="flex h-full">
      <SessionList
        sessions={sessions}
        activeId={activeSessionId}
        onSelect={setActiveSessionId}
      />
      <div className="flex-1 flex flex-col">
        {!activeSessionId ? (
          <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
            Select a session to view the transcript
          </div>
        ) : (
          <>
            {transcript ? (
              <ChatTranscript transcript={transcript} />
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
                Loading transcript…
              </div>
            )}
            <ComposeBox
              sessionId={activeSessionId}
              onSent={() => qc.invalidateQueries({ queryKey: ['session', activeSessionId] })}
            />
          </>
        )}
      </div>
    </div>
  )
}
```

**Step 6: Commit**

```bash
git add src/views/ChatSessions.tsx src/components/SessionList.tsx src/components/ChatTranscript.tsx src/components/ComposeBox.tsx src/hooks/useSessions.ts
git commit -m "feat: add Chat Sessions view with transcript and compose"
```

---

## Task 15: Overview View

**Files:**
- Modify: `src/views/Overview.tsx`

**Step 1: Write Overview**

```tsx
// src/views/Overview.tsx
import { useGatewayStore } from '../store'
import { useChannels } from '../hooks/useChannels'
import { useUsage } from '../hooks/useUsage'

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className="text-3xl font-bold">{value}</div>
      {sub && <div className="text-xs text-gray-500 mt-1">{sub}</div>}
    </div>
  )
}

export function Overview() {
  const { connectionStatus, agentRuns } = useGatewayStore()
  const { data: channels } = useChannels()
  const { data: usage } = useUsage()

  const activeRuns = agentRuns.filter(r => r.status === 'running' || r.status === 'thinking' || r.status === 'tool_call')
  const connectedChannels = channels?.filter(c => c.status === 'connected').length ?? 0
  const todayCost = usage?.totalCostUsd ?? 0

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold mb-6">Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Gateway"
          value={connectionStatus === 'connected' ? '✓ Online' : '✗ Offline'}
          sub={connectionStatus}
        />
        <StatCard
          label="Active Agents"
          value={activeRuns.length}
          sub={`${agentRuns.length} total`}
        />
        <StatCard
          label="Connected Channels"
          value={connectedChannels}
          sub={`of ${channels?.length ?? 0} configured`}
        />
        <StatCard
          label="Total Cost"
          value={`$${todayCost.toFixed(4)}`}
          sub="all time"
        />
      </div>

      {/* Recent agent runs */}
      <div>
        <h2 className="text-sm font-medium text-gray-400 mb-3">Recent Activity</h2>
        {agentRuns.length === 0 ? (
          <p className="text-gray-500 text-sm">No recent activity.</p>
        ) : (
          <div className="space-y-2">
            {agentRuns.slice(0, 5).map(run => (
              <div key={run.id} className="bg-gray-900 border border-gray-800 rounded px-3 py-2 flex items-center gap-3 text-sm">
                <span className={`w-2 h-2 rounded-full ${run.status === 'complete' ? 'bg-green-500' : run.status === 'error' ? 'bg-red-500' : 'bg-blue-500 animate-pulse'}`} />
                <span className="font-mono text-xs text-gray-400">{run.id.slice(0, 12)}</span>
                <span className="text-gray-500 text-xs capitalize">{run.status}</span>
                <span className="ml-auto text-xs text-gray-600">
                  {run.events.length} events
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add src/views/Overview.tsx
git commit -m "feat: add Overview dashboard"
```

---

## Task 16: Final Polish & Verify

**Step 1: Check TypeScript compiles cleanly**

```bash
npm run build
```

Fix any type errors before proceeding.

**Step 2: Check that all routes load**

```bash
npm run dev
```

Navigate to each route: `/`, `/activity`, `/sessions`, `/channels`, `/cron`, `/usage`, `/settings`.

Expected: No blank screens, no console errors, layout renders correctly.

**Step 3: Verify Settings persistence**

1. Go to `/settings`, enter a URL and token, click Save
2. Refresh the page
3. Expected: Values still populated (persisted via Zustand + localStorage)

**Step 4: Fix any remaining issues found in Steps 1-3**

**Step 5: Final commit**

```bash
git add -A
git commit -m "feat: claw-manager v0.1 — full dashboard with agent activity, chat sessions, channels, cron, usage"
```

---

## Notes for Implementer

- **OpenClaw WebSocket endpoint:** The actual WS path may differ from `/ws`. Check `openclaw gateway --verbose` output or look at `src/gateway/server-http.ts` in the openclaw source for the upgrade path.
- **RPC HTTP path:** `/__openclaw/rpc` is from `control-ui-contract.ts`. Verify with the actual gateway source if calls fail.
- **Agent event method names:** The event names (`agent.thinking`, `agent.tool_call`, etc.) are guesses based on source structure. Check `src/gateway/server-chat.agent-events.test.ts` and `src/gateway/agent-event-assistant-text.ts` in openclaw source for actual names.
- **sessions.preview shape:** May return different structure than `SessionTranscript` — adjust types as needed once you see real responses.
- **Token:** Run `openclaw gateway --verbose` to see the token in logs, or check `~/.openclaw/config.json`.
