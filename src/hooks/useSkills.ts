import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export interface SkillInstallOption {
  id: string
  kind: string
  label: string
  bins?: string[]
}

export interface SkillMissing {
  bins: string[]
  anyBins: string[]
  env: string[]
  config: string[]
  os: string[]
}

export interface SkillEntry {
  name: string
  skillKey?: string
  description?: string
  version?: string
  enabled?: boolean
  source?: string
  emoji?: string
  eligible?: boolean
  bundled?: boolean
  disabled?: boolean
  always?: boolean
  homepage?: string
  baseDir?: string
  filePath?: string
  missing?: SkillMissing
  install?: SkillInstallOption[]
  requirements?: SkillMissing
  blockedByAllowlist?: boolean
}

interface SkillsResponse {
  ok?: boolean
  count?: number
  skills?: SkillEntry[]
  bins?: SkillEntry[]
  workspaceDir?: string
  managedSkillsDir?: string
}

export type SkillCategory =
  | 'workspace'
  | 'personal'
  | 'managed'
  | 'bundled'
  | 'extra'

export function categorizeSource(source?: string): SkillCategory {
  if (!source) return 'bundled'
  if (source.includes('workspace')) return 'workspace'
  if (source.includes('personal')) return 'personal'
  if (source.includes('managed')) return 'managed'
  if (source.includes('extra')) return 'extra'
  return 'bundled'
}

export function useSkills() {
  return useQuery({
    queryKey: ['skills'],
    queryFn: () => api<SkillsResponse>('/runtime/skills'),
    refetchInterval: 30_000,
  })
}
