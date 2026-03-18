// src/App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { ConnectionBadge } from './components/ConnectionBadge'
import { SSEProvider } from './lib/SSEProvider'
import { Dashboard } from './views/Dashboard'
import { AgentList } from './views/AgentList'
import { AgentWorkspace } from './views/AgentWorkspace'
import { AgentSessions } from './views/agent/AgentSessions'
import { AgentActivity } from './views/agent/AgentActivity'
import { AgentSettings } from './views/agent/AgentSettings'
import { Channels } from './views/Channels'
import { Usage } from './views/Usage'
import { Settings } from './views/Settings'
import { Skills } from './views/Skills'
import { ToastProvider } from './components/Toast'

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem('clawpilot:sidebar-collapsed') === '1')

  useEffect(() => {
    window.localStorage.setItem('clawpilot:sidebar-collapsed', sidebarCollapsed ? '1' : '0')
  }, [sidebarCollapsed])

  return (
    <BrowserRouter>
      <ToastProvider>
        <SSEProvider>
        <div className="app-shell font-body">
          <div className="pointer-events-none absolute inset-0 opacity-80">
            <div className="absolute -top-28 left-[8%] h-72 w-72 rounded-full bg-red-200/35 blur-3xl" />
            <div className="absolute top-[32%] -right-20 h-80 w-80 rounded-full bg-red-100/35 blur-3xl" />
            <div className="absolute bottom-0 left-[38%] h-72 w-72 rounded-full bg-slate-200/35 blur-3xl" />
          </div>
          <div className="app-shell-content">
            <div
              className={`panel-card app-sidebar ${sidebarCollapsed ? 'app-sidebar-collapsed' : 'app-sidebar-expanded'}`}
            >
              <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(v => !v)} />
              <ConnectionBadge compact={sidebarCollapsed} />
            </div>
            <main className="panel-card app-main">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/agents" element={<AgentList />} />
                <Route path="/agents/:agentId" element={<AgentWorkspace />}>
                  <Route index element={<AgentSessions />} />
                  <Route path="activity" element={<AgentActivity />} />
                  <Route path="settings" element={<AgentSettings />} />
                </Route>
                <Route path="/channels" element={<Channels />} />
                <Route path="/usage" element={<Usage />} />
                <Route path="/skills" element={<Skills />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </main>
          </div>
        </div>
        </SSEProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
