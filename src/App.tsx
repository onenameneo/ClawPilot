// src/App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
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

export default function App() {
  return (
    <BrowserRouter>
      <SSEProvider>
        <div className="app-shell font-body">
          <div className="pointer-events-none absolute inset-0 opacity-80">
            <div className="absolute -top-28 left-[8%] h-72 w-72 rounded-full bg-red-200/35 blur-3xl" />
            <div className="absolute top-[32%] -right-20 h-80 w-80 rounded-full bg-red-100/35 blur-3xl" />
            <div className="absolute bottom-0 left-[38%] h-72 w-72 rounded-full bg-slate-200/35 blur-3xl" />
          </div>
          <div className="relative flex h-full gap-3 md:gap-4 lg:gap-5 overflow-hidden">
            <div className="panel-card flex flex-col w-[270px] shrink-0 overflow-hidden">
              <Sidebar />
              <ConnectionBadge />
            </div>
            <main className="panel-card flex-1 overflow-auto">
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
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </main>
          </div>
        </div>
      </SSEProvider>
    </BrowserRouter>
  )
}
