// src/lib/client.ts
import { GatewayWsClient } from './ws'

let wsClient: GatewayWsClient | null = null

export function initClients(
  token: string,
  opts?: { onStatusChange?: (s: import('./ws').WsClientStatus) => void }
): { wsClient: GatewayWsClient } {
  wsClient?.disconnect()
  // Use Vite dev proxy path to avoid conflict with Vite HMR /ws
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const wsUrl = `${proto}//${location.host}/__claw_ws`
  wsClient = new GatewayWsClient(wsUrl, token, opts)
  return { wsClient }
}

export function getWsClient() { return wsClient }
