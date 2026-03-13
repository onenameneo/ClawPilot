// src/store/gateway.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChannelStatus, AgentRun, ConnectionStatus } from '../types/openclaw'

export interface GatewayConfig {
  url: string
  token: string
}

interface GatewayState {
  // Config (persisted)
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

  // Locale
  locale: 'zh' | 'en'
  setLocale: (locale: 'zh' | 'en') => void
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
          return { agentRuns: [run, ...state.agentRuns].slice(0, 50) }
        }),
      clearAgentRuns: () => set({ agentRuns: [] }),

      activeSessionId: null,
      setActiveSessionId: (activeSessionId) => set({ activeSessionId }),

      locale: 'zh',
      setLocale: (locale) => {
        import('i18next').then(({ default: i18n }) => i18n.changeLanguage(locale))
        set({ locale })
      },
    }),
    {
      name: 'claw-manager-config',
      partialize: (state) => ({ config: state.config, locale: state.locale }),
    }
  )
)
