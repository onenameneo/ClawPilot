# Claw Manager

A React dashboard for monitoring and managing a local [OpenClaw](https://github.com/openclaw/openclaw) gateway.

## Features

- **Overview** — gateway status, active agents, channel count, cost at a glance
- **Agent Activity** — real-time feed of agent runs with tool calls, thinking, and results
- **Chat Sessions** — browse session history and send messages directly
- **Channels** — health status of all configured messaging channels
- **Cron Jobs** — scheduled task list with run history
- **Usage & Cost** — token usage charts and model cost breakdown

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:5173, go to **Settings**, and enter your OpenClaw gateway URL and auth token.

Find your token in `~/.openclaw/config.yaml` or by running:
```bash
openclaw gateway --verbose
```

## Stack

React 19 · Vite · TypeScript · TailwindCSS v4 · Zustand · React Query · Recharts
