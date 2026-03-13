import React from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAgents } from '../hooks/useAgents'
import { useGatewayStore } from '../store'
import { LayoutDashboard, Bot, Radio, BarChart3, Settings, ChevronRight, Zap, ChevronsLeft, ChevronsRight, Languages } from 'lucide-react'
import { AgentAvatar } from './AgentAvatar'

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  collapsed,
}: {
  to: string
  label: string
  icon: typeof Bot
  end?: boolean
  collapsed: boolean
}) {
  return (
    <NavLink
      to={to}
      end={end}
      aria-label={label}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `group flex items-center rounded-xl cursor-pointer transition-all duration-200 ${
          collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5 text-[13px]'
        } ${
          isActive
            ? 'bg-red-600 text-white shadow-lg shadow-red-300/30 font-semibold'
            : 'text-slate-800/65 hover:text-slate-800 hover:bg-white/55'
        }`
      }
    >
      <Icon className="w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105" strokeWidth={1.75} />
      {!collapsed && label}
    </NavLink>
  )
}

export function Sidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const { data: agents = [] } = useAgents()
  const agentRuns = useGatewayStore(s => s.agentRuns)
  const locale = useGatewayStore(s => s.locale)
  const setLocale = useGatewayStore(s => s.setLocale)

  const toggleLocale = () => setLocale(locale === 'zh' ? 'en' : 'zh')

  const globalLinks = [
    { to: '/', label: t('sidebar.dashboard'), icon: LayoutDashboard, end: true },
    { to: '/agents', label: t('sidebar.allAgents'), icon: Bot },
  ]

  const bottomLinks = [
    { to: '/channels', label: t('sidebar.channels'), icon: Radio },
    { to: '/usage', label: t('sidebar.usage'), icon: BarChart3 },
    { to: '/settings', label: t('sidebar.settings'), icon: Settings },
  ]

  const toggleLabel = collapsed ? t('sidebar.expandSidebar') : t('sidebar.collapseSidebar')

  return (
    <nav className={`relative flex-1 py-5 flex flex-col overflow-y-auto transition-[padding] duration-300 ${collapsed ? 'px-2.5' : 'px-3.5'}`}>
      {/* Logo */}
      <div className={`mb-7 ${collapsed ? 'px-0' : 'px-2.5'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
          <div className="w-8 h-8 rounded-xl bg-linear-to-br from-red-600 to-red-500 flex items-center justify-center shadow-md shadow-red-300/30 shrink-0">
            <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          {!collapsed && <span className="text-[15px] font-heading font-extrabold text-slate-900 tracking-tight">Claw Manager</span>}
          {!collapsed && (
            <button
              type="button"
              onClick={onToggle}
              aria-label={toggleLabel}
              title={toggleLabel}
              className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 bg-white/65 text-slate-600 transition-all duration-200 hover:bg-white hover:text-slate-900 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
            >
              <ChevronsLeft size={15} />
            </button>
          )}
        </div>
        {collapsed && (
          <div className="mt-2 flex justify-center">
            <button
              type="button"
              onClick={onToggle}
              aria-label={toggleLabel}
              title={toggleLabel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/70 bg-white/65 text-slate-600 transition-all duration-200 hover:bg-white hover:text-slate-900 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
            >
              <ChevronsRight size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Main nav */}
      <div className="space-y-0.5">
        {globalLinks.map(link => (
          <NavItem key={link.to} {...link} collapsed={collapsed} />
        ))}
      </div>

      {/* Agents */}
      {agents.length > 0 && (
        <div className="mt-7">
          {!collapsed && <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400 font-semibold px-3 mb-2">
            {t('sidebar.agents')}
          </div>}
          <div className="space-y-1">
            {agents.map(agent => {
              const isBusy = agentRuns.some(r => r.agentId === agent.id && r.status === 'running')
              return (
                <NavLink
                  key={agent.id}
                  to={`/agents/${agent.id}`}
                  aria-label={agent.name}
                  title={collapsed ? agent.name : undefined}
                  className={({ isActive }) =>
                    `flex items-center rounded-xl cursor-pointer transition-all duration-200 ${
                      collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5 text-[13px]'
                    } ${
                      isActive
                        ? 'bg-red-600 text-white shadow-lg shadow-red-300/30 font-semibold'
                        : 'text-slate-800/65 hover:text-slate-800 hover:bg-white/55'
                    }`
                  }
                >
                  <div className="relative">
                    <AgentAvatar
                      name={agent.name}
                      avatarUrl={agent.avatarUrl}
                      sizeClassName="w-5 h-5"
                      iconClassName="w-3 h-3"
                      className="rounded-lg bg-red-50 text-slate-600"
                    />
                    {isBusy && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-400 ring-2 ring-white/90 animate-pulse" />
                    )}
                  </div>
                  {!collapsed && <>
                    <span className="truncate flex-1">{agent.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-current/45 shrink-0" />
                  </>}
                </NavLink>
              )
            })}
          </div>
        </div>
      )}

      {/* Bottom links */}
      <div className="mt-auto pt-4 border-t border-slate-200/70 space-y-0.5">
        {bottomLinks.map((link, i) => (
          <React.Fragment key={link.to}>
            <NavItem {...link} collapsed={collapsed} />
            {i === 1 && (
              <button
                type="button"
                onClick={toggleLocale}
                title={t('lang.tooltip')}
                className={`group flex items-center rounded-xl cursor-pointer transition-all duration-200 text-slate-800/65 hover:text-slate-800 hover:bg-white/55 ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5 text-[13px]'
                }`}
              >
                <Languages className="w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105" strokeWidth={1.75} />
                {!collapsed && t('lang.label')}
              </button>
            )}
          </React.Fragment>
        ))}
      </div>
    </nav>
  )
}
