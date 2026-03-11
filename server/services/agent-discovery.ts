import { readFileSync, existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { config } from '../config.js'

export interface AgentInfo {
  id: string
  name: string
  emoji?: string
  workspace: string
  hasSOUL: boolean
  hasMemory: boolean
  hasSkills: boolean
}

/** Parse IDENTITY.md frontmatter for name and emoji */
function parseIdentity(identityPath: string): { name?: string; emoji?: string } {
  try {
    const content = readFileSync(identityPath, 'utf-8')
    const nameMatch = content.match(/^#\s*(.+)/m) ?? content.match(/name:\s*(.+)/mi)
    const emojiMatch = content.match(/emoji:\s*(.+)/mi) ?? content.match(/([\p{Emoji_Presentation}\p{Extended_Pictographic}])/u)
    return {
      name: nameMatch?.[1]?.trim(),
      emoji: emojiMatch?.[1]?.trim(),
    }
  } catch {
    return {}
  }
}

/** Discover all agents from openclaw.json config + workspace scan */
export async function discoverAgents(): Promise<AgentInfo[]> {
  const agents: AgentInfo[] = []

  // 1. Agents from openclaw.json config
  for (const agentConf of config.agentList) {
    const workspace = agentConf.workspace ?? join(config.workspaceRoot, 'agents', agentConf.id)
    const identityPath = join(workspace, 'IDENTITY.md')
    const identity = existsSync(identityPath) ? parseIdentity(identityPath) : {}

    agents.push({
      id: agentConf.id,
      name: agentConf.name ?? identity.name ?? agentConf.id,
      emoji: identity.emoji,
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
    if (!mainAgent.workspace || mainAgent.workspace === join(config.workspaceRoot, 'agents', 'main')) {
      // Main agent uses the root workspace
      mainAgent.workspace = config.workspaceRoot
      const identityPath = join(config.workspaceRoot, 'IDENTITY.md')
      if (existsSync(identityPath)) {
        const identity = parseIdentity(identityPath)
        mainAgent.name = identity.name ?? mainAgent.name
        mainAgent.emoji = identity.emoji
      }
      mainAgent.hasSOUL = existsSync(join(config.workspaceRoot, 'SOUL.md'))
      mainAgent.hasMemory = existsSync(join(config.workspaceRoot, 'MEMORY.md'))
      mainAgent.hasSkills = existsSync(join(config.workspaceRoot, 'skills'))
    }
  }

  return agents
}

/** Get workspace path for an agent */
export function getAgentWorkspace(agentId: string): string | null {
  const agentConf = config.agentList.find(a => a.id === agentId)
  if (!agentConf) return null

  if (agentId === 'main') return config.workspaceRoot

  return agentConf.workspace ?? join(config.workspaceRoot, 'agents', agentId)
}
