import WebSocket from 'ws'
import { randomUUID } from 'node:crypto'
import {
  loadOrCreateDeviceIdentity,
  buildDeviceAuthPayload,
  signPayload,
  type DeviceIdentity,
} from './device-identity.js'

export type WsClientStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

type PendingRequest = {
  resolve: (value: unknown) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
}

// OpenClaw frame types
type ReqFrame = { type: 'req'; id: string; method: string; params?: unknown }
type ResFrame = { type: 'res'; id: string; ok: boolean; payload?: unknown; error?: { code: string; message: string; details?: unknown } }
type EventFrame = { type: 'event'; event: string; payload?: unknown; seq?: number }

export type GatewayEvent = { event: string; payload?: unknown; seq?: number }
type EventHandler = (evt: GatewayEvent) => void

const REQUEST_TIMEOUT = 30_000

export class GatewayWsClient {
  private url: string
  private token: string
  private ws: WebSocket | null = null
  private pending = new Map<string, PendingRequest>()
  private eventHandlers: EventHandler[] = []
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectDelay = 1000
  private _status: WsClientStatus = 'disconnected'
  private onStatusChange?: (s: WsClientStatus) => void
  private stopping = false
  private deviceIdentity: DeviceIdentity | null = null
  private connectNonce: string | null = null

  constructor(
    url: string,
    token: string,
    opts?: { onStatusChange?: (s: WsClientStatus) => void }
  ) {
    this.url = url
    this.token = token
    this.onStatusChange = opts?.onStatusChange
    // Load or create device identity for secure connections
    try {
      this.deviceIdentity = loadOrCreateDeviceIdentity()
      console.log(`[ws-adapter] Device identity: ${this.deviceIdentity.deviceId.slice(0, 12)}...`)
    } catch (e) {
      console.warn('[ws-adapter] Could not load device identity:', (e as Error).message)
    }
  }

  get status() { return this._status }

  connect() {
    if (this.ws) return
    this.stopping = false
    this.setStatus('connecting')
    console.log(`[ws-adapter] Connecting to ${this.url}`)

    // Do NOT set an origin header — backend clients without browser origin
    // qualify for shouldSkipBackendSelfPairing() in the gateway, which lets
    // gateway-client + backend mode + token auth skip device pairing on localhost.
    const ws = new WebSocket(this.url)
    this.ws = ws

    ws.on('open', () => {
      this.reconnectDelay = 1000
      console.log('[ws-adapter] WebSocket opened, waiting for connect.challenge...')
    })

    ws.on('message', (data: WebSocket.Data) => {
      let parsed: unknown
      try { parsed = JSON.parse(data.toString()) } catch { return }

      const frame = parsed as { type?: unknown }

      if (frame.type === 'event') {
        const evt = parsed as EventFrame
        if (evt.event === 'connect.challenge') {
          // Extract nonce from challenge
          const payload = evt.payload as { nonce?: string } | undefined
          this.connectNonce = payload?.nonce ?? null
          this.sendConnect()
          return
        }
        this.eventHandlers.forEach(h => {
          try { h({ event: evt.event, payload: evt.payload, seq: evt.seq }) } catch { /* ignore */ }
        })
        return
      }

      if (frame.type === 'res') {
        const res = parsed as ResFrame
        const pending = this.pending.get(res.id)
        if (!pending) return
        clearTimeout(pending.timer)
        this.pending.delete(res.id)
        if (res.ok) {
          pending.resolve(res.payload)
        } else {
          pending.reject(new Error(res.error?.message ?? 'request failed'))
        }
      }
    })

    ws.on('error', (err) => {
      console.error('[ws-adapter] WS error:', err.message)
      this.setStatus('error')
    })

    ws.on('close', () => {
      this.ws = null
      if (!this.stopping) {
        this.setStatus('error')
        this.scheduleReconnect()
      }
    })
  }

  disconnect() {
    this.stopping = true
    this.setStatus('disconnected')
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.ws?.close()
    this.ws = null
    // Reject all pending requests
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer)
      p.reject(new Error('disconnected'))
      this.pending.delete(id)
    }
  }

  call<T = unknown>(method: string, params?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('gateway not connected'))
        return
      }
      const id = randomUUID()
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`request timeout: ${method}`))
      }, REQUEST_TIMEOUT)
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer })
      const frame: ReqFrame = { type: 'req', id, method, params }
      this.ws.send(JSON.stringify(frame))
    })
  }

  onEvent(handler: EventHandler) {
    this.eventHandlers.push(handler)
    return () => { this.eventHandlers = this.eventHandlers.filter(h => h !== handler) }
  }

  private sendConnect() {
    const clientId = 'gateway-client'
    const clientMode = 'backend'
    const role = 'operator'
    const scopes = ['operator.admin']
    const signedAtMs = Date.now()
    const nonce = this.connectNonce ?? ''

    // Build device identity block if available
    let device: {
      id: string
      publicKey: string
      signature: string
      signedAt: number
      nonce: string
    } | undefined

    if (this.deviceIdentity && nonce) {
      try {
        const payload = buildDeviceAuthPayload({
          deviceId: this.deviceIdentity.deviceId,
          clientId,
          clientMode,
          role,
          scopes,
          signedAtMs,
          token: this.token,
          nonce,
        })
        const signature = signPayload(this.deviceIdentity.privateKey, payload)
        device = {
          id: this.deviceIdentity.deviceId,
          publicKey: this.deviceIdentity.publicKey,
          signature,
          signedAt: signedAtMs,
          nonce,
        }
      } catch (e) {
        console.warn('[ws-adapter] Device signing failed:', (e as Error).message)
      }
    }

    const params: Record<string, unknown> = {
      minProtocol: 3,
      maxProtocol: 3,
      client: {
        id: clientId,
        version: '0.2',
        platform: 'node',
        mode: clientMode,
      },
      role,
      scopes,
      auth: { token: this.token },
    }

    if (device) {
      params.device = device
    }

    this.call<{ ok: boolean }>('connect', params)
      .then(() => {
        console.log('[ws-adapter] Connected and authenticated' + (device ? ' (with device identity)' : ''))
        this.setStatus('connected')
      })
      .catch((err) => {
        console.error('[ws-adapter] Connect failed:', err.message)
        this.setStatus('error')
        this.ws?.close()
      })
  }

  private setStatus(s: WsClientStatus) {
    this._status = s
    this.onStatusChange?.(s)
  }

  private scheduleReconnect() {
    if (this.stopping) return
    console.log(`[ws-adapter] Reconnecting in ${this.reconnectDelay}ms...`)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.7, 15000)
      this.connect()
    }, this.reconnectDelay)
  }
}
