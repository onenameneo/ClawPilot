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

export interface UploadedFileRef {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  url: string
}

export async function uploadFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadedFileRef> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/runtime/uploads')
    xhr.responseType = 'json'

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      const percent = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)))
      onProgress?.(percent)
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const json = xhr.response as UploadedFileRef | null
        if (json && typeof json.id === 'string') {
          onProgress?.(100)
          resolve(json)
          return
        }
        try {
          const parsed = JSON.parse(xhr.responseText) as UploadedFileRef
          onProgress?.(100)
          resolve(parsed)
        } catch {
          reject(new Error('Invalid upload response'))
        }
        return
      }
      const message = typeof xhr.responseText === 'string' && xhr.responseText.trim()
        ? xhr.responseText
        : `HTTP ${xhr.status}`
      reject(new Error(message))
    }

    xhr.onerror = () => reject(new Error('Upload request failed'))
    xhr.onabort = () => reject(new Error('Upload cancelled'))

    const form = new FormData()
    form.set('file', file)
    xhr.send(form)
  })
}
