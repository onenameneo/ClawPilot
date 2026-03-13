import { Hono } from 'hono'
import { getGateway } from '../gateway/connection.js'
import { ALLOWED_METHODS } from '../gateway/allowlist.js'
import { getUploadRecord } from '../services/upload-store.js'

export const intentRoutes = new Hono()

interface ChatAttachmentRef {
  uploadId: string
  kind?: 'image' | 'file'
  name?: string
}

function normalizeAttachmentRefs(value: unknown): ChatAttachmentRef[] {
  if (!Array.isArray(value)) return []
  const refs: ChatAttachmentRef[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const uploadId = typeof record.uploadId === 'string' ? record.uploadId.trim() : ''
    if (!uploadId) continue
    const kind = record.kind === 'image' || record.kind === 'file' ? record.kind : undefined
    const name = typeof record.name === 'string' ? record.name.trim() : undefined
    refs.push({ uploadId, kind, name })
  }
  return refs
}

async function buildChatSendPayload(message: string, refs: ChatAttachmentRef[]): Promise<{
  message: string
  attachments?: Array<{ type: 'image'; mimeType: string; fileName: string; content: string }>
}> {
  if (refs.length === 0) return { message }
  const imageAttachments: Array<{ type: 'image'; mimeType: string; fileName: string; content: string }> = []
  const previewLines: string[] = []

  for (const ref of refs) {
    const upload = await getUploadRecord(ref.uploadId)
    if (!upload) continue
    if (!upload.mimeType.startsWith('image/')) continue
    const name = ref.name || upload.name
    const previewUrl = `/api/runtime/uploads/${upload.id}/raw`
    imageAttachments.push({
      type: 'image',
      mimeType: upload.mimeType,
      fileName: name,
      content: Buffer.from(upload.bytes).toString('base64'),
    })
    previewLines.push(`![${name}](${previewUrl})`)
  }

  const parts: string[] = [message.trim()]
  if (previewLines.length > 0) {
    parts.push(`Attached previews:\n${previewLines.join('\n')}`)
  }

  const finalMessage = parts.filter(Boolean).join('\n\n---\n')
  return imageAttachments.length > 0
    ? { message: finalMessage, attachments: imageAttachments }
    : { message: finalMessage }
}

// Dedicated chat.send handler with upload references.
intentRoutes.post('/chat.send', async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}))
    const sessionKey = typeof body.sessionKey === 'string' ? body.sessionKey.trim() : ''
    const message = typeof body.message === 'string' ? body.message : ''
    const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : ''
    const deliver = Boolean(body.deliver)
    const attachmentRefs = normalizeAttachmentRefs((body as Record<string, unknown>).attachmentRefs)

    if (!sessionKey || !idempotencyKey) {
      return c.json({ error: 'sessionKey and idempotencyKey are required.' }, 400)
    }
    const payload = await buildChatSendPayload(message, attachmentRefs)
    if (!payload.message.trim()) {
      return c.json({ error: 'message cannot be empty.' }, 400)
    }
    const result = await getGateway().call('chat.send', {
      sessionKey,
      message: payload.message,
      ...(payload.attachments ? { attachments: payload.attachments } : {}),
      idempotencyKey,
      deliver,
    })
    return c.json(result ?? { ok: true })
  } catch (e) {
    return c.json({ error: (e as Error).message }, 502)
  }
})

// Generic intent handler: POST /api/intents/:method
// Body is forwarded as params to the gateway
intentRoutes.post('/:method{.+}', async (c) => {
  const method = c.req.param('method')

  if (!ALLOWED_METHODS.has(method)) {
    return c.json({ error: `Method not allowed: ${method}` }, 403)
  }

  try {
    const body = await c.req.json().catch(() => ({}))
    const result = await getGateway().call(method, body)
    return c.json(result ?? { ok: true })
  } catch (e) {
    return c.json({ error: (e as Error).message }, 502)
  }
})
