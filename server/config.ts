import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

interface OpenClawConfig {
  gateway: {
    port?: number
    auth?: { token?: string; password?: string }
  }
  agents?: {
    defaults?: { workspace?: string }
    list?: Array<{
      id: string
      name?: string
      workspace?: string
      agentDir?: string
    }>
  }
}

function loadOpenClawConfig(): OpenClawConfig {
  const configPath = join(homedir(), '.openclaw', 'openclaw.json')
  try {
    const raw = readFileSync(configPath, 'utf-8')
    return JSON.parse(raw) as OpenClawConfig
  } catch {
    console.warn(`[config] Could not read ${configPath}`)
    return { gateway: {} }
  }
}

const clawConfig = loadOpenClawConfig()

export const config = {
  /** Gateway WebSocket URL */
  gatewayUrl: process.env.GATEWAY_URL ?? `ws://localhost:${clawConfig.gateway.port ?? 18789}`,

  /** Gateway auth token (server-custodied, never exposed to browser) */
  gatewayToken: process.env.GATEWAY_TOKEN ?? clawConfig.gateway.auth?.token ?? '',

  /** Root workspace directory */
  workspaceRoot: process.env.WORKSPACE_ROOT ?? clawConfig.agents?.defaults?.workspace ?? join(homedir(), '.openclaw', 'workspace'),

  /** Path to openclaw.json for agent discovery */
  openclawConfigPath: join(homedir(), '.openclaw', 'openclaw.json'),

  /** Server port */
  port: Number(process.env.PORT ?? 3100),

  /** Raw agent list from config */
  agentList: clawConfig.agents?.list ?? [],
}
