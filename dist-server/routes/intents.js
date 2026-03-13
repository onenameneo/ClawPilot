import { Hono } from 'hono';
import { getGateway } from '../gateway/connection.js';
import { ALLOWED_METHODS } from '../gateway/allowlist.js';
import { getUploadRecord } from '../services/upload-store.js';
export const intentRoutes = new Hono();
function normalizeAttachmentRefs(value) {
    if (!Array.isArray(value))
        return [];
    const refs = [];
    for (const item of value) {
        if (!item || typeof item !== 'object')
            continue;
        const record = item;
        const uploadId = typeof record.uploadId === 'string' ? record.uploadId.trim() : '';
        if (!uploadId)
            continue;
        const kind = record.kind === 'image' || record.kind === 'file' ? record.kind : undefined;
        const name = typeof record.name === 'string' ? record.name.trim() : undefined;
        refs.push({ uploadId, kind, name });
    }
    return refs;
}
async function buildChatSendPayload(message, refs) {
    if (refs.length === 0)
        return { message };
    const imageAttachments = [];
    const previewLines = [];
    for (const ref of refs) {
        const upload = await getUploadRecord(ref.uploadId);
        if (!upload)
            continue;
        if (!upload.mimeType.startsWith('image/'))
            continue;
        const name = ref.name || upload.name;
        const previewUrl = `/api/runtime/uploads/${upload.id}/raw`;
        imageAttachments.push({
            type: 'image',
            mimeType: upload.mimeType,
            fileName: name,
            content: Buffer.from(upload.bytes).toString('base64'),
        });
        previewLines.push(`![${name}](${previewUrl})`);
    }
    const parts = [message.trim()];
    if (previewLines.length > 0) {
        parts.push(`Attached previews:\n${previewLines.join('\n')}`);
    }
    const finalMessage = parts.filter(Boolean).join('\n\n---\n');
    return imageAttachments.length > 0
        ? { message: finalMessage, attachments: imageAttachments }
        : { message: finalMessage };
}
// Dedicated chat.send handler with upload references.
intentRoutes.post('/chat.send', async (c) => {
    try {
        const body = await c.req.json().catch(() => ({}));
        const sessionKey = typeof body.sessionKey === 'string' ? body.sessionKey.trim() : '';
        const message = typeof body.message === 'string' ? body.message : '';
        const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
        const deliver = Boolean(body.deliver);
        const attachmentRefs = normalizeAttachmentRefs(body.attachmentRefs);
        if (!sessionKey || !idempotencyKey) {
            return c.json({ error: 'sessionKey and idempotencyKey are required.' }, 400);
        }
        const payload = await buildChatSendPayload(message, attachmentRefs);
        if (!payload.message.trim()) {
            return c.json({ error: 'message cannot be empty.' }, 400);
        }
        const result = await getGateway().call('chat.send', {
            sessionKey,
            message: payload.message,
            ...(payload.attachments ? { attachments: payload.attachments } : {}),
            idempotencyKey,
            deliver,
        });
        return c.json(result ?? { ok: true });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Generic intent handler: POST /api/intents/:method
// Body is forwarded as params to the gateway
intentRoutes.post('/:method{.+}', async (c) => {
    const method = c.req.param('method');
    if (!ALLOWED_METHODS.has(method)) {
        return c.json({ error: `Method not allowed: ${method}` }, 403);
    }
    try {
        const body = await c.req.json().catch(() => ({}));
        const result = await getGateway().call(method, body);
        return c.json(result ?? { ok: true });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
//# sourceMappingURL=intents.js.map