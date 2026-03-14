import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSkills, categorizeSource } from '../hooks/useSkills'
import type { SkillEntry, SkillCategory } from '../hooks/useSkills'
import { intent } from '../lib/api'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  Puzzle, Plus, RefreshCw, Loader2, Search, Trash2,
  CheckCircle2, XCircle, AlertTriangle, ExternalLink,
  FolderOpen, Package, User, Globe, Zap,
  ChevronDown, ChevronRight,
} from 'lucide-react'

type FilterTab = 'all' | SkillCategory | 'eligible' | 'unavailable'

const CATEGORY_META: Record<SkillCategory, {
  label: string
  zhLabel: string
  icon: typeof Package
  color: string
  desc: string
  zhDesc: string
}> = {
  workspace: {
    label: 'Workspace',
    zhLabel: '工作区',
    icon: FolderOpen,
    color: 'bg-blue-100 text-blue-700',
    desc: 'Skills in the workspace skills/ directory',
    zhDesc: '位于工作区 skills/ 目录下',
  },
  personal: {
    label: 'Personal',
    zhLabel: '个人',
    icon: User,
    color: 'bg-violet-100 text-violet-700',
    desc: 'Agent-specific personal skills',
    zhDesc: 'Agent 专属技能',
  },
  managed: {
    label: 'Managed',
    zhLabel: '已安装',
    icon: Package,
    color: 'bg-emerald-100 text-emerald-700',
    desc: 'Installed via openclaw skills install',
    zhDesc: '通过 openclaw skills install 安装',
  },
  bundled: {
    label: 'Bundled',
    zhLabel: '内置',
    icon: Globe,
    color: 'bg-slate-100 text-slate-600',
    desc: 'Built-in skills shipped with OpenClaw',
    zhDesc: 'OpenClaw 内置技能',
  },
  extra: {
    label: 'Extensions',
    zhLabel: '扩展',
    icon: Zap,
    color: 'bg-amber-100 text-amber-700',
    desc: 'From OpenClaw extension packages',
    zhDesc: '来自 OpenClaw 扩展包',
  },
}

function hasMissingDeps(skill: SkillEntry): boolean {
  const m = skill.missing
  if (!m) return false
  return (m.bins?.length > 0 || m.anyBins?.length > 0 || m.env?.length > 0 || m.config?.length > 0 || m.os?.length > 0)
}

function StatusDot({ skill }: { skill: SkillEntry }) {
  if (skill.disabled) {
    return <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" title="Disabled" />
  }
  if (skill.eligible) {
    return <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Ready" />
  }
  if (hasMissingDeps(skill)) {
    return <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Missing dependencies" />
  }
  return <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" title="Not eligible" />
}

function MissingDepsInfo({ skill }: { skill: SkillEntry }) {
  const m = skill.missing
  if (!m) return null
  const items: string[] = [
    ...(m.bins ?? []).map(b => `bin: ${b}`),
    ...(m.anyBins ?? []).map(b => `bin (any): ${b}`),
    ...(m.env ?? []).map(e => `env: ${e}`),
    ...(m.config ?? []).map(c => `config: ${c}`),
    ...(m.os ?? []).map(o => `os: ${o}`),
  ]
  if (items.length === 0) return null

  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      <AlertTriangle className="w-3 h-3 text-amber-500 mt-0.5 shrink-0" />
      {items.map(item => (
        <span key={item} className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-mono">
          {item}
        </span>
      ))}
      {skill.install && skill.install.length > 0 && (
        <span className="text-[10px] text-amber-600 ml-1">
          → {skill.install[0].label}
        </span>
      )}
    </div>
  )
}

/** Extract agent name from baseDir for personal skills: .../workspace/<agentId>/skills/... */
function extractAgentFromPath(baseDir?: string): string | null {
  if (!baseDir) return null
  const match = baseDir.match(/workspace\/([^/]+)\/skills/)
  return match?.[1] ?? null
}

function SkillCard({ skill, onUpdate, isUpdating, onUninstall, isUninstalling }: {
  skill: SkillEntry
  onUpdate: (key: string) => void
  isUpdating: boolean
  onUninstall: (key: string) => void
  isUninstalling: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const cat = categorizeSource(skill.source)
  const meta = CATEGORY_META[cat]
  const key = skill.skillKey ?? skill.name
  const ownerAgent = cat === 'personal' ? extractAgentFromPath(skill.baseDir) : null

  return (
    <div className="flex flex-col px-5 py-3.5 group">
      <div className="flex items-start gap-3">
        {/* Emoji / Icon */}
        <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-base shrink-0 mt-0.5">
          {skill.emoji || <Puzzle className="w-4 h-4 text-slate-400" />}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusDot skill={skill} />
            <span className="text-sm font-semibold text-slate-900">{skill.name}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${meta.color}`}>
              {meta.label}
            </span>
            {ownerAgent && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-medium">
                @ {ownerAgent}
              </span>
            )}
            {skill.always && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 font-medium">
                always
              </span>
            )}
            {skill.blockedByAllowlist && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 font-medium">
                blocked
              </span>
            )}
          </div>
          {skill.description && (
            <p className={`text-xs text-slate-500 mt-0.5 ${expanded ? '' : 'line-clamp-2'}`}>
              {skill.description}
            </p>
          )}

          {/* Missing deps warning */}
          {hasMissingDeps(skill) && !expanded && (
            <div className="mt-1">
              <span className="text-[10px] text-amber-600 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Missing dependencies
              </span>
            </div>
          )}

          {/* Expanded details */}
          {expanded && (
            <div className="mt-2 space-y-1.5">
              {hasMissingDeps(skill) && <MissingDepsInfo skill={skill} />}
              {skill.baseDir && (
                <div className="text-[11px] text-slate-400 font-mono truncate flex items-center gap-1">
                  <FolderOpen className="w-3 h-3 shrink-0" />
                  {skill.baseDir}
                </div>
              )}
              {skill.homepage && (
                <a
                  href={skill.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-blue-500 hover:text-blue-700 flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  {skill.homepage}
                </a>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => onUpdate(key)}
            disabled={isUpdating}
            className="soft-btn text-xs text-slate-500 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {isUpdating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
          </button>
          {(cat === 'managed' || cat === 'workspace') && (
            <button
              onClick={() => onUninstall(key)}
              disabled={isUninstalling}
              className="soft-btn text-xs text-slate-400 hover:text-red-600 px-2.5 py-1.5 rounded-lg hover:bg-red-50 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {isUninstalling ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Trash2 className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function Skills() {
  const { t } = useTranslation()
  const { data, isLoading, refetch } = useSkills()
  const [installing, setInstalling] = useState(false)
  const [installInput, setInstallInput] = useState('')
  const [showInstall, setShowInstall] = useState(false)
  const [updatingSkill, setUpdatingSkill] = useState<string | null>(null)
  const [uninstallingSkill, setUninstallingSkill] = useState<string | null>(null)
  const [confirmUninstall, setConfirmUninstall] = useState<{ key: string; name: string } | null>(null)
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all')

  const allSkills = useMemo(() => data?.skills ?? data?.bins ?? [], [data])

  // Counts per category
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: allSkills.length, eligible: 0, unavailable: 0 }
    for (const s of allSkills) {
      const cat = categorizeSource(s.source)
      c[cat] = (c[cat] ?? 0) + 1
      if (s.eligible) c.eligible++
      if (hasMissingDeps(s) || s.disabled) c.unavailable++
    }
    return c
  }, [allSkills])

  // Filter & search
  const filteredSkills = useMemo(() => {
    let list = allSkills
    if (activeFilter === 'eligible') {
      list = list.filter(s => s.eligible)
    } else if (activeFilter === 'unavailable') {
      list = list.filter(s => hasMissingDeps(s) || s.disabled)
    } else if (activeFilter !== 'all') {
      list = list.filter(s => categorizeSource(s.source) === activeFilter)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q) ||
        s.skillKey?.toLowerCase().includes(q)
      )
    }
    return list
  }, [allSkills, activeFilter, search])

  // Group by category for display
  const grouped = useMemo(() => {
    const groups: Record<SkillCategory, SkillEntry[]> = {
      workspace: [], personal: [], managed: [], extra: [], bundled: [],
    }
    for (const s of filteredSkills) {
      const cat = categorizeSource(s.source)
      groups[cat].push(s)
    }
    return groups
  }, [filteredSkills])

  const handleInstall = async () => {
    if (!installInput.trim()) return
    setInstalling(true)
    try {
      await intent('skills.install', { skillKey: installInput.trim() })
      setInstallInput('')
      setShowInstall(false)
      refetch()
    } catch {
      // silent
    } finally {
      setInstalling(false)
    }
  }

  const handleUninstall = (skillKey: string) => {
    const skill = allSkills.find(s => (s.skillKey ?? s.name) === skillKey)
    const name = skill?.name ?? skillKey
    setConfirmUninstall({ key: skillKey, name })
  }

  const doUninstall = async () => {
    if (!confirmUninstall) return
    const { key } = confirmUninstall
    setUninstallingSkill(key)
    try {
      await intent('skills.uninstall', { skillKey: key })
      refetch()
    } catch {
      // silent
    } finally {
      setUninstallingSkill(null)
    }
  }

  const handleUpdate = async (skillKey: string) => {
    setUpdatingSkill(skillKey)
    try {
      await intent('skills.update', { skillKey })
      refetch()
    } catch {
      // silent
    } finally {
      setUpdatingSkill(null)
    }
  }

  const filterTabs: { key: FilterTab; label: string; icon?: typeof CheckCircle2 }[] = [
    { key: 'all', label: t('skills.filterAll') },
    { key: 'eligible', label: t('skills.filterEligible'), icon: CheckCircle2 },
    { key: 'unavailable', label: t('skills.filterUnavailable'), icon: XCircle },
    { key: 'managed', label: t('skills.filterManaged') },
    { key: 'bundled', label: t('skills.filterBundled') },
    { key: 'workspace', label: t('skills.filterWorkspace') },
    { key: 'personal', label: t('skills.filterPersonal') },
  ]

  return (
    <div className="page-wrap max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">{t('skills.title')}</h1>
          <p className="page-subtitle mt-1">{t('skills.subtitle')}</p>
        </div>
        <button
          onClick={() => setShowInstall(true)}
          className="soft-btn bg-red-600 text-white hover:bg-red-700 px-4 py-2 text-xs font-medium rounded-lg flex items-center gap-2"
        >
          <Plus className="w-3.5 h-3.5" />
          {t('skills.install')}
        </button>
      </div>

      {/* Summary cards */}
      {!isLoading && allSkills.length > 0 && (
        <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
          <div className="metric-card">
            <div className="text-xs text-slate-500 mb-0.5">{t('skills.total')}</div>
            <div className="text-xl font-bold text-slate-900">{allSkills.length}</div>
          </div>
          <div className="metric-card">
            <div className="text-xs text-slate-500 mb-0.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {t('skills.ready')}
            </div>
            <div className="text-xl font-bold text-emerald-600">{counts.eligible}</div>
          </div>
          <div className="metric-card">
            <div className="text-xs text-slate-500 mb-0.5">{t('skills.filterManaged')}</div>
            <div className="text-xl font-bold text-slate-700">{counts.managed ?? 0}</div>
          </div>
          <div className="metric-card">
            <div className="text-xs text-slate-500 mb-0.5">{t('skills.filterBundled')}</div>
            <div className="text-xl font-bold text-slate-700">{counts.bundled ?? 0}</div>
          </div>
          <div className="metric-card">
            <div className="text-xs text-slate-500 mb-0.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              {t('skills.filterUnavailable')}
            </div>
            <div className="text-xl font-bold text-amber-600">{counts.unavailable}</div>
          </div>
        </div>
      )}

      {/* Search + Filters */}
      {!isLoading && allSkills.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('skills.searchPlaceholder')}
              className="w-full text-sm border border-slate-200 rounded-lg pl-9 pr-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-red-200"
            />
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1">
            {filterTabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeFilter === tab.key
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/80 bg-white/60 border border-slate-200/60'
                }`}
              >
                {tab.icon && <tab.icon className="w-3 h-3" />}
                {tab.label}
                {counts[tab.key] !== undefined && (
                  <span className={`text-[10px] ${activeFilter === tab.key ? 'text-white/70' : 'text-slate-400'}`}>
                    {counts[tab.key]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {isLoading && <p className="text-slate-500 text-sm">{t('common.loading')}</p>}

      {!isLoading && allSkills.length === 0 && (
        <div className="panel-card flex flex-col items-center justify-center py-16 text-slate-500">
          <Puzzle className="w-10 h-10 mb-3" />
          <p className="text-sm">{t('skills.noSkills')}</p>
        </div>
      )}

      {/* Grouped skill list */}
      {!isLoading && filteredSkills.length > 0 && (
        <div className="space-y-4">
          {(Object.entries(grouped) as [SkillCategory, SkillEntry[]][])
            .filter(([, items]) => items.length > 0)
            .map(([cat, items]) => {
              const meta = CATEGORY_META[cat]
              const Icon = meta.icon
              return (
                <div key={cat}>
                  <div className="flex items-center gap-2 mb-2 px-1">
                    <Icon className="w-4 h-4 text-slate-500" />
                    <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      {meta.label}
                    </h2>
                    <span className="text-[10px] text-slate-400">{items.length}</span>
                    <span className="text-[10px] text-slate-400 hidden md:inline">— {meta.desc}</span>
                  </div>
                  <div className="panel-card divide-y divide-slate-100/80">
                    {items.map(skill => (
                      <SkillCard
                        key={skill.skillKey ?? skill.name}
                        skill={skill}
                        onUpdate={handleUpdate}
                        isUpdating={updatingSkill === (skill.skillKey ?? skill.name)}
                        onUninstall={handleUninstall}
                        isUninstalling={uninstallingSkill === (skill.skillKey ?? skill.name)}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
        </div>
      )}

      {!isLoading && filteredSkills.length === 0 && allSkills.length > 0 && (
        <div className="panel-card flex flex-col items-center justify-center py-12 text-slate-500">
          <Search className="w-8 h-8 mb-2" />
          <p className="text-sm">{t('skills.noMatch')}</p>
        </div>
      )}

      {/* Install location info */}
      {data?.managedSkillsDir && (
        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 px-1">
          <FolderOpen className="w-3 h-3" />
          {t('skills.installLocation')}: <span className="font-mono">{data.managedSkillsDir}</span>
        </div>
      )}

      {/* Install modal */}
      {showInstall && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="panel-card p-6 max-w-md w-full mx-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">{t('skills.install')}</h3>
            <p className="text-xs text-slate-500 mb-4">{t('skills.installHint')}</p>
            <input
              type="text"
              value={installInput}
              onChange={e => setInstallInput(e.target.value)}
              placeholder="skill-key or npm-package-name"
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-red-200 mb-4 font-mono"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleInstall()}
            />
            {data?.managedSkillsDir && (
              <p className="text-[11px] text-slate-400 mb-4 flex items-center gap-1">
                <FolderOpen className="w-3 h-3" />
                {t('skills.willInstallTo')}: <span className="font-mono">{data.managedSkillsDir}</span>
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setShowInstall(false); setInstallInput('') }}
                className="soft-btn px-4 py-2 text-xs font-medium rounded-lg text-slate-600 hover:bg-slate-100"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleInstall}
                disabled={installing || !installInput.trim()}
                className="soft-btn bg-red-600 text-white hover:bg-red-700 px-4 py-2 text-xs font-medium rounded-lg flex items-center gap-2 disabled:opacity-50"
              >
                {installing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('skills.install')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Uninstall confirm dialog */}
      <ConfirmDialog
        open={!!confirmUninstall}
        onOpenChange={open => { if (!open) setConfirmUninstall(null) }}
        title={t('skills.uninstall')}
        description={t('skills.uninstallConfirm', { name: confirmUninstall?.name ?? '' })}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={doUninstall}
      />
    </div>
  )
}
