// src/lib/rpc.ts

export class GatewayRpcClient {
  #baseUrl: string
  #token: string

  constructor(baseUrl: string, token: string) {
    this.#baseUrl = baseUrl
    this.#token = token
  }

  async call<T = unknown>(method: string, params?: unknown): Promise<T> {
    const res = await fetch(`${this.#baseUrl}/__openclaw/rpc`, {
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
