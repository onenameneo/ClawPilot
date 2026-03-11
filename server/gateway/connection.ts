import { EventEmitter } from 'node:events'
import { GatewayWsClient, type GatewayEvent, type WsClientStatus } from './ws-adapter.js'
import { config } from '../config.js'

// Singleton gateway connection + event bus
let client: GatewayWsClient | null = null
const eventBus = new EventEmitter()
eventBus.setMaxListeners(100) // Support many SSE clients

let currentStatus: WsClientStatus = 'disconnected'

export function getGateway(): GatewayWsClient {
  if (!client) throw new Error('Gateway not initialized')
  return client
}

export function getGatewayStatus(): WsClientStatus {
  return currentStatus
}

export function getEventBus(): EventEmitter {
  return eventBus
}

export function initGateway(): void {
  if (client) {
    client.disconnect()
  }

  if (!config.gatewayToken) {
    console.error('[gateway] No token found in ~/.openclaw/openclaw.json — cannot connect')
    return
  }

  console.log(`[gateway] Initializing connection to ${config.gatewayUrl}`)

  client = new GatewayWsClient(config.gatewayUrl, config.gatewayToken, {
    onStatusChange: (s) => {
      currentStatus = s
      eventBus.emit('gateway-status', s)
      console.log(`[gateway] Status: ${s}`)
    },
  })

  // Bridge all gateway events to the event bus
  client.onEvent((evt: GatewayEvent) => {
    eventBus.emit('gateway-event', evt)
  })

  client.connect()
}

export function shutdownGateway(): void {
  client?.disconnect()
  client = null
}
