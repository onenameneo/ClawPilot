// src/lib/ws.ts
import type { WsRequest, WsResponse } from '../types/openclaw'

type PendingRequest = {
  resolve: (result: unknown) => void
  reject: (err: Error) => void
}

type EventHandler = (method: string, params: unknown) => void

export type WsClientStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

export class GatewayWsClient {
  #url: string
  #token: string
  #ws: WebSocket | null = null
  #pending = new Map<string, PendingRequest>()
  #eventHandlers: EventHandler[] = []
  #reconnectTimer: ReturnType<typeof setTimeout> | null = null
  #reconnectDelay = 1000
  #status: WsClientStatus = 'disconnected'
  #onStatusChange?: (s: WsClientStatus) => void

  constructor(
    url: string,
    token: string,
    opts?: { onStatusChange?: (s: WsClientStatus) => void }
  ) {
    this.#url = url
    this.#token = token
    this.#onStatusChange = opts?.onStatusChange
  }

  get status() { return this.#status }

  connect() {
    if (this.#ws) return
    this.#setStatus('connecting')
    const ws = new WebSocket(this.#url)
    this.#ws = ws

    ws.onopen = () => {
      this.#reconnectDelay = 1000
      this.#sendRaw({ id: 'connect', method: 'connect', params: { token: this.#token } })
    }

    ws.onmessage = (ev) => {
      try {
        const msg: WsResponse = JSON.parse(ev.data as string)
        if (msg.id === 'connect') {
          this.#setStatus('connected')
          return
        }
        if (msg.id && this.#pending.has(msg.id)) {
          const p = this.#pending.get(msg.id)!
          this.#pending.delete(msg.id)
          if (msg.error) p.reject(new Error(msg.error.message))
          else p.resolve(msg.result)
          return
        }
        if (msg.method) {
          this.#eventHandlers.forEach(h => h(msg.method!, msg.result))
        }
      } catch { /* ignore parse errors */ }
    }

    ws.onerror = () => {
      this.#setStatus('error')
    }

    ws.onclose = () => {
      this.#ws = null
      if (this.#status !== 'disconnected') {
        this.#setStatus('error')
        this.#scheduleReconnect()
      }
    }
  }

  disconnect() {
    this.#setStatus('disconnected')
    if (this.#reconnectTimer) clearTimeout(this.#reconnectTimer)
    this.#ws?.close()
    this.#ws = null
  }

  call<T = unknown>(method: string, params?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID()
      this.#pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      this.#sendRaw({ id, method, params })
    })
  }

  onEvent(handler: EventHandler) {
    this.#eventHandlers.push(handler)
    return () => { this.#eventHandlers = this.#eventHandlers.filter(h => h !== handler) }
  }

  #sendRaw(msg: WsRequest) {
    if (this.#ws?.readyState === WebSocket.OPEN) {
      this.#ws.send(JSON.stringify(msg))
    }
  }

  #setStatus(s: WsClientStatus) {
    this.#status = s
    this.#onStatusChange?.(s)
  }

  #scheduleReconnect() {
    this.#reconnectTimer = setTimeout(() => {
      this.#reconnectDelay = Math.min(this.#reconnectDelay * 2, 30000)
      this.connect()
    }, this.#reconnectDelay)
  }
}
