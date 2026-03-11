/** Thin fetch wrapper for the backend REST API */
export async function api<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...opts?.headers,
    },
  })
  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText)
    throw new Error(body || `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

/** POST to /api/intents/:method */
export async function intent<T = unknown>(method: string, params?: unknown): Promise<T> {
  return api<T>(`/intents/${method}`, {
    method: 'POST',
    body: JSON.stringify(params ?? {}),
  })
}
