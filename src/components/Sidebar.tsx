// src/components/Sidebar.tsx
import { NavLink } from 'react-router-dom'

const NAV = [
  { to: '/', label: 'Overview', icon: '⬡' },
  { to: '/activity', label: 'Agent Activity', icon: '⚡' },
  { to: '/sessions', label: 'Chat Sessions', icon: '💬' },
  { to: '/channels', label: 'Channels', icon: '📡' },
  { to: '/cron', label: 'Cron Jobs', icon: '🕐' },
  { to: '/usage', label: 'Usage', icon: '📊' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
]

export function Sidebar() {
  return (
    <nav className="w-52 bg-gray-900 border-r border-gray-800 flex flex-col py-4">
      <div className="px-4 mb-6">
        <span className="text-lg font-bold text-orange-400">🦞 Claw Manager</span>
      </div>
      <ul className="flex-1 space-y-1 px-2">
        {NAV.map(({ to, label, icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? 'bg-orange-500/20 text-orange-300'
                    : 'text-gray-400 hover:text-gray-100 hover:bg-gray-800'
                }`
              }
            >
              <span>{icon}</span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
