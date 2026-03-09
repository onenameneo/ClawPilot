// src/lib/client.ts
import { GatewayWsClient } from './ws'
import { GatewayRpcClient } from './rpc'

let wsClient: GatewayWsClient | null = null
let rpcClient: GatewayRpcClient | null = null

export function initClients(
  token: string,
  opts?: { onStatusChange?: (s: import('./ws').WsClientStatus) => void }
): { wsClient: GatewayWsClient; rpcClient: GatewayRpcClient } {
  wsClient?.disconnect()
  // Use Vite dev proxy — WS connects to same host, proxy forwards to gateway
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const wsUrl = `${proto}//${location.host}/ws`
  wsClient = new GatewayWsClient(wsUrl, token, opts)
  rpcClient = new GatewayRpcClient(token)
  return { wsClient, rpcClient }
}

export function getWsClient() { return wsClient }
export function getRpcClient() { return rpcClient }
