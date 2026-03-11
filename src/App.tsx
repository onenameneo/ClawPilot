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
        <div className="flex h-screen bg-gray-50 text-gray-900 overflow-hidden font-body">
          <div className="flex flex-col w-60 shrink-0 bg-white/80 backdrop-blur-xl border-r border-gray-200/50">
            <Sidebar />
            <ConnectionBadge />
          </div>
          <main className="flex-1 overflow-auto bg-linear-to-br from-gray-50 via-white to-red-50/30">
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
      </SSEProvider>
    </BrowserRouter>
  )
}
