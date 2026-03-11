import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { config } from '../config.js'

export interface AgentInfo {
  id: string
  name: string
  emoji?: string
  avatar?: string
  avatarUrl?: string
  workspace: string
  hasSOUL: boolean
  hasMemory: boolean
  hasSkills: boolean
}

interface OpenClawRuntimeConfig {
  workspaceRoot: string
  agentList: Array<{
    id: string
    name?: string
    workspace?: string
    agentDir?: string
  }>
}

function readOpenClawRuntimeConfig(): OpenClawRuntimeConfig {
  try {
    const raw = readFileSync(config.openclawConfigPath, 'utf-8')
    const parsed = JSON.parse(raw) as {
      agents?: {
        defaults?: { workspace?: string }
        list?: Array<{ id: string; name?: string; workspace?: string; agentDir?: string }>
      }
    }
    return {
      workspaceRoot: parsed.agents?.defaults?.workspace ?? join(homedir(), '.openclaw', 'workspace'),
      agentList: parsed.agents?.list ?? [],
    }
  } catch {
    return {
      workspaceRoot: join(homedir(), '.openclaw', 'workspace'),
      agentList: [],
    }
  }
}

function normalizeFieldValue(value: string | undefined): string | undefined {
  if (!value) return undefined
  const cleaned = value
    .trim()
    .replace(/^[-_*`\s]+|[-_*`\s]+$/g, '')
    .replace(/\s+$/g, '')
  if (!cleaned) return undefined
  if (/^\(_.*\)$/.test(cleaned) || /^_\(.*\)_$/.test(cleaned)) return undefined
  if (/^fill this in/i.test(cleaned)) return undefined
  return cleaned
}

function extractIdentityField(content: string, label: string): string | undefined {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = [
    new RegExp(`^\\s*-\\s*\\*\\*${escaped}:\\*\\*\\s*(.+)$`, 'im'),
    new RegExp(`^\\s*\\*\\*${escaped}:\\*\\*\\s*(.+)$`, 'im'),
    new RegExp(`^\\s*-\\s*\\*\\*${escaped}\\*\\*\\s*:\\s*(.+)$`, 'im'),
    new RegExp(`^\\s*\\*\\*${escaped}\\*\\*\\s*:\\s*(.+)$`, 'im'),
    new RegExp(`^\\s*-\\s*${escaped}\\s*:\\s*(.+)$`, 'im'),
    new RegExp(`^\\s*${escaped}\\s*:\\s*(.+)$`, 'im'),
  ]
  for (const pattern of patterns) {
    const match = content.match(pattern)
    const value = normalizeFieldValue(match?.[1])
    if (value) return value
  }
  return undefined
}

/** Parse IDENTITY.md for name/emoji/avatar */
function parseIdentity(identityPath: string): { name?: string; emoji?: string; avatar?: string } {
  try {
    const content = readFileSync(identityPath, 'utf-8')
    const extractedName = extractIdentityField(content, 'Name')
    const extractedEmoji = extractIdentityField(content, 'Emoji')
    const extractedAvatar = extractIdentityField(content, 'Avatar')
    const heading = normalizeFieldValue(content.match(/^#\s*(.+)/m)?.[1])
    const headingName = heading && !/identity/i.test(heading) ? heading : undefined
    const emojiFallback = content.match(/([\p{Emoji_Presentation}\p{Extended_Pictographic}])/u)?.[1]
    return {
      name: extractedName ?? headingName,
      emoji: extractedEmoji ?? emojiFallback,
      avatar: extractedAvatar,
    }
  } catch {
    return {}
  }
}

/** Discover all agents from openclaw.json config + workspace scan */
export async function discoverAgents(): Promise<AgentInfo[]> {
  const agents: AgentInfo[] = []
  const runtimeConfig = readOpenClawRuntimeConfig()

  // 1. Agents from openclaw.json config
  for (const agentConf of runtimeConfig.agentList) {
    const workspace = agentConf.workspace ?? join(runtimeConfig.workspaceRoot, 'agents', agentConf.id)
    const identityPath = join(workspace, 'IDENTITY.md')
    const identity = existsSync(identityPath) ? parseIdentity(identityPath) : {}

    agents.push({
      id: agentConf.id,
      name: identity.name ?? agentConf.name ?? agentConf.id,
      emoji: identity.emoji,
      avatar: identity.avatar,
      avatarUrl: identity.avatar
        ? identity.avatar.startsWith('data:image/')
          ? identity.avatar
          : `/api/workspace/agents/${agentConf.id}/avatar`
        : undefined,
      workspace,
      hasSOUL: existsSync(join(workspace, 'SOUL.md')),
      hasMemory: existsSync(join(workspace, 'MEMORY.md')),
      hasSkills: existsSync(join(workspace, 'skills')),
    })
  }

  // 2. Also check the default workspace (for the "main" agent that uses root workspace)
  const mainExists = agents.some(a => a.id === 'main')
  if (mainExists) {
    const mainAgent = agents.find(a => a.id === 'main')!
    if (!mainAgent.workspace || mainAgent.workspace === join(runtimeConfig.workspaceRoot, 'agents', 'main')) {
      // Main agent uses the root workspace
      mainAgent.workspace = runtimeConfig.workspaceRoot
      const identityPath = join(runtimeConfig.workspaceRoot, 'IDENTITY.md')
      if (existsSync(identityPath)) {
        const identity = parseIdentity(identityPath)
        mainAgent.name = identity.name ?? mainAgent.name
        mainAgent.emoji = identity.emoji
        mainAgent.avatar = identity.avatar
        mainAgent.avatarUrl = identity.avatar
          ? identity.avatar.startsWith('data:image/')
            ? identity.avatar
            : `/api/workspace/agents/main/avatar`
          : undefined
      }
      mainAgent.hasSOUL = existsSync(join(runtimeConfig.workspaceRoot, 'SOUL.md'))
      mainAgent.hasMemory = existsSync(join(runtimeConfig.workspaceRoot, 'MEMORY.md'))
      mainAgent.hasSkills = existsSync(join(runtimeConfig.workspaceRoot, 'skills'))
    }
  }

  return agents
}

/** Get workspace path for an agent */
export function getAgentWorkspace(agentId: string): string | null {
  const runtimeConfig = readOpenClawRuntimeConfig()
  const agentConf = runtimeConfig.agentList.find(a => a.id === agentId)
  if (!agentConf) return null

  if (agentId === 'main') return runtimeConfig.workspaceRoot

  return agentConf.workspace ?? join(runtimeConfig.workspaceRoot, 'agents', agentId)
}
