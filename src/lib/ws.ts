// src/lib/ws.ts

export type WsClientStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

type PendingRequest = {
  resolve: (value: unknown) => void
  reject: (err: Error) => void
}

// openclaw frame types
type ReqFrame = { type: 'req'; id: string; method: string; params?: unknown }
type ResFrame = { type: 'res'; id: string; ok: boolean; payload?: unknown; error?: { code: string; message: string; details?: unknown } }
type EventFrame = { type: 'event'; event: string; payload?: unknown; seq?: number }

export type GatewayEvent = { event: string; payload?: unknown; seq?: number }
type EventHandler = (evt: GatewayEvent) => void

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
  #connectNonce: string | null = null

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
      // Wait for connect.challenge event before sending connect
    }

    ws.onmessage = (ev) => {
      let parsed: unknown
      try { parsed = JSON.parse(ev.data as string) } catch { return }

      const frame = parsed as { type?: unknown }

      if (frame.type === 'event') {
        const evt = parsed as EventFrame
        if (evt.event === 'connect.challenge') {
          const nonce = (evt.payload as { nonce?: string } | undefined)?.nonce ?? null
          this.#connectNonce = nonce
          this.#sendConnect()
          return
        }
        this.#eventHandlers.forEach(h => h({ event: evt.event, payload: evt.payload, seq: evt.seq }))
        return
      }

      if (frame.type === 'res') {
        const res = parsed as ResFrame
        const pending = this.#pending.get(res.id)
        if (!pending) return
        this.#pending.delete(res.id)
        if (res.ok) {
          pending.resolve(res.payload)
        } else {
          pending.reject(new Error(res.error?.message ?? 'request failed'))
        }
      }
    }

    ws.onerror = () => {
      this.#setStatus('error')
    }

    ws.onclose = () => {
      this.#ws = null
      this.#connectNonce = null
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
      if (!this.#ws || this.#ws.readyState !== WebSocket.OPEN) {
        reject(new Error('gateway not connected'))
        return
      }
      const id = crypto.randomUUID()
      this.#pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      const frame: ReqFrame = { type: 'req', id, method, params }
      this.#ws.send(JSON.stringify(frame))
    })
  }

  onEvent(handler: EventHandler) {
    this.#eventHandlers.push(handler)
    return () => { this.#eventHandlers = this.#eventHandlers.filter(h => h !== handler) }
  }

  #sendConnect() {
    const params = {
      minProtocol: 3,
      maxProtocol: 3,
      client: {
        id: 'claw-manager',
        version: '0.1',
        platform: 'web',
        mode: 'webchat',
      },
      role: 'operator',
      scopes: ['operator.admin'],
      auth: { token: this.#token },
      nonce: this.#connectNonce,
    }
    void this.call<{ ok: boolean }>('connect', params)
      .then(() => {
        this.#setStatus('connected')
      })
      .catch(() => {
        this.#setStatus('error')
        this.#ws?.close()
      })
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
