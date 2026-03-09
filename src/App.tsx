// src/App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Sidebar } from './components/Sidebar'
import { ConnectionBadge } from './components/ConnectionBadge'
import { GatewayProvider } from './lib/GatewayProvider'
import { Overview } from './views/Overview'
import { AgentActivity } from './views/AgentActivity'
import { ChatSessions } from './views/ChatSessions'
import { Channels } from './views/Channels'
import { Cron } from './views/Cron'
import { Usage } from './views/Usage'
import { Settings } from './views/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <GatewayProvider>
        <div className="flex h-screen bg-gray-950 text-gray-100 overflow-hidden">
          <div className="flex flex-col w-52 shrink-0">
            <Sidebar />
            <ConnectionBadge />
          </div>
          <main className="flex-1 overflow-auto">
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/activity" element={<AgentActivity />} />
              <Route path="/sessions" element={<ChatSessions />} />
              <Route path="/channels" element={<Channels />} />
              <Route path="/cron" element={<Cron />} />
              <Route path="/usage" element={<Usage />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </main>
        </div>
      </GatewayProvider>
    </BrowserRouter>
  )
}
