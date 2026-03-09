// src/views/Settings.tsx
import { useState, useEffect } from 'react'
import { useGatewayStore } from '../store'

export function Settings() {
  const { config, setConfig } = useGatewayStore()
  const [url, setUrl] = useState(config.url)
  const [token, setToken] = useState(config.token)
  const [saved, setSaved] = useState(false)

  // Sync if config changes externally
  useEffect(() => {
    setUrl(config.url)
    setToken(config.token)
  }, [config.url, config.token])

  const save = () => {
    setConfig({ url: url.trim(), token: token.trim() })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="p-8 max-w-lg">
      <h1 className="text-xl font-semibold mb-2">Settings</h1>
      <p className="text-sm text-gray-500 mb-6">Configure your OpenClaw gateway connection.</p>

      <div className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Gateway URL</label>
          <input
            className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/30"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="http://localhost:18789"
            spellCheck={false}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Auth Token</label>
          <input
            type="password"
            className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/30"
            value={token}
            onChange={e => setToken(e.target.value)}
            placeholder="your-gateway-token"
          />
          <p className="text-xs text-gray-500 mt-1.5">
            Find your token in <code className="text-orange-300 bg-gray-900 px-1 rounded">~/.openclaw/config.yaml</code> or run{' '}
            <code className="text-orange-300 bg-gray-900 px-1 rounded">openclaw gateway --verbose</code>
          </p>
        </div>

        <button
          onClick={save}
          className="bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white px-5 py-2 rounded-md text-sm font-medium transition-colors"
        >
          {saved ? '✓ Saved & Connected' : 'Save & Connect'}
        </button>
      </div>
    </div>
  )
}
