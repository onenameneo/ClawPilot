// src/lib/rpc.ts

export class GatewayRpcClient {
  #token: string

  constructor(token: string) {
    this.#token = token
  }

  async call<T = unknown>(method: string, params?: unknown): Promise<T> {
    const res = await fetch('/__openclaw/rpc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.#token}`,
      },
      body: JSON.stringify({ method, params }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
    const data = await res.json() as { result?: T; error?: { message: string } }
    if (data.error) throw new Error(data.error.message)
    return data.result as T
  }
}
