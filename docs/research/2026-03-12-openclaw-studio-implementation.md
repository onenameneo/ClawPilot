# OpenClaw Studio Implementation Notes

Date: 2026-03-12  
Source analyzed: `https://github.com/grp06/openclaw-studio` (local clone in `/tmp/openclaw-studio-ref`)

## 1) Runtime architecture pattern

OpenClaw Studio uses a strict split:

- Browser only talks to Studio server routes:
  - read: `/api/runtime/*`
  - write: `/api/intents/*`
  - stream: `/api/runtime/stream` (SSE)
- Studio server owns the upstream Gateway WebSocket adapter and method allowlist.

Reference:

- `ARCHITECTURE.md`
- `src/lib/controlplane/openclaw-adapter.ts`
- `src/app/api/runtime/stream/route.ts`

## 2) Agent management pattern

Agent lifecycle operations are routed as intents:

- Create agent:
  - `config.get` -> infer workspace path -> `agents.create`
  - file: `src/app/api/intents/agent-create/route.ts`
- Rename agent:
  - `agents.update`
  - file: `src/app/api/intents/agent-rename/route.ts`
- Delete agent:
  - `agents.delete`
  - file: `src/app/api/intents/agent-delete/route.ts`

For safer deletes, Studio also wraps delete in a best-effort transaction:

1. Move agent state/workspace to trash
2. Remove agent cron jobs (with backup)
3. Delete agent
4. On failure, restore cron jobs and restore trashed state

Reference:

- `src/features/agents/operations/deleteAgentOperation.ts`
- `src/app/api/runtime/agent-state/route.ts`
- `src/app/api/intents/cron-remove-agent/route.ts`
- `src/app/api/intents/cron-restore/route.ts`

## 3) Session management pattern

Session operations are explicit and non-destructive by default:

- List/preview:
  - `sessions.list`, `sessions.preview`
- Reset conversation:
  - `sessions.reset` (not delete)
  - file: `src/app/api/intents/sessions-reset/route.ts`

Agent/session hydration uses:

- `agents.list`
- `sessions.list` (to map main session per agent)
- `sessions.preview` for lightweight preview snippets

Reference:

- `src/features/agents/operations/agentFleetHydration.ts`
- `src/features/agents/operations/runtimeWriteTransport.ts`

## 4) Agent file editing pattern

Studio does not write files directly from app server filesystem routes for this feature.
It uses Gateway file APIs:

- Read: `agents.files.get`
- Write: `agents.files.set`

UI maintains editor state cleanly:

- loading/saving/error
- dirty tracking
- discard vs save

Reference:

- `src/app/api/runtime/agent-file/route.ts`
- `src/app/api/intents/agent-file-set/route.ts`
- `src/features/agents/components/AgentInspectPanels.tsx` (`useAgentFilesEditor`)

## 5) Streaming/replay robustness pattern

SSE stream supports resume with `Last-Event-ID`:

- client persists last event id in sessionStorage
- reconnect includes `lastEventId`
- server replays outbox entries before tailing live events

Reference:

- `src/features/agents/state/useRuntimeEventStream.ts`
- `src/app/api/runtime/stream/route.ts`

## 6) What we should borrow in claw-manager

High-value items already aligned or started:

- Move config/persona file editing to gateway-backed `agents.files.get/set` first, local fallback second.
- Use `sessions.reset` for chat cleanup UX instead of delete semantics.
- Keep write operations behind explicit intent endpoints and strict allowlist.

Next upgrades worth doing:

1. Separate read routes (`/runtime/*`) and write routes (`/intents/*`) consistently.
2. Add dirty/discard/save workflow for multi-file edits in one panel (batch save semantics).
3. Add SSE resume/replay support for reliable reconnect behavior.
4. Adopt transactional deletion flow for agent + related cron/state.

## 7) Quick route/method map (Studio)

- `agents.create/update/delete`
- `agents.files.get/set`
- `sessions.list/preview/reset/patch`
- `cron.list/add/remove/run`
- `config.get/set`
- `exec.approval.resolve`

Primary allowlist reference:

- `src/lib/controlplane/openclaw-adapter.ts`
