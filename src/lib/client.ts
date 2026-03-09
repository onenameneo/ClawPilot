// src/lib/client.ts
import { GatewayWsClient } from './ws'
import { GatewayRpcClient } from './rpc'

let wsClient: GatewayWsClient | null = null
let rpcClient: GatewayRpcClient | null = null

export function initClients(
  url: string,
  token: string,
  opts?: { onStatusChange?: (s: import('./ws').WsClientStatus) => void }
): { wsClient: GatewayWsClient; rpcClient: GatewayRpcClient } {
  wsClient?.disconnect()
  const wsUrl = url.replace(/^http/, 'ws') + '/ws'
  wsClient = new GatewayWsClient(wsUrl, token, opts)
  rpcClient = new GatewayRpcClient(url, token)
  return { wsClient, rpcClient }
}

export function getWsClient() { return wsClient }
export function getRpcClient() { return rpcClient }
