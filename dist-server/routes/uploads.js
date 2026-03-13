import { Hono } from 'hono';
import { buildUploadDataUrl, getUploadBytes, getUploadMeta, saveUpload } from '../services/upload-store.js';
export const uploadRoutes = new Hono();
function asUploadLike(value) {
    if (!value || typeof value !== 'object')
        return null;
    const maybe = value;
    if (typeof maybe.arrayBuffer !== 'function')
        return null;
    return maybe;
}
uploadRoutes.post('/uploads', async (c) => {
    try {
        const form = await c.req.formData();
        const uploadLike = asUploadLike(form.get('file'));
        if (!uploadLike) {
            return c.json({ error: 'Missing file in form field "file".' }, 400);
        }
        const fileName = typeof uploadLike.name === 'string' ? uploadLike.name : 'upload.bin';
        const mimeType = typeof uploadLike.type === 'string' ? uploadLike.type : 'application/octet-stream';
        if (!mimeType.startsWith('image/')) {
            return c.json({ error: 'Only image uploads are supported.' }, 400);
        }
        const bytes = new Uint8Array(await uploadLike.arrayBuffer());
        const saved = await saveUpload({ name: fileName, mimeType, bytes });
        return c.json({
            id: saved.id,
            name: saved.name,
            mimeType: saved.mimeType,
            sizeBytes: saved.sizeBytes,
            createdAt: saved.createdAt,
            url: `/api/runtime/uploads/${saved.id}`,
        });
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : 'Upload failed.';
        return c.json({ error: msg }, 400);
    }
});
uploadRoutes.get('/uploads/:id', async (c) => {
    const id = c.req.param('id');
    const meta = await getUploadMeta(id);
    if (!meta)
        return c.json({ error: 'Upload not found.' }, 404);
    return c.json({
        id: meta.id,
        name: meta.name,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        createdAt: meta.createdAt,
        dataUrlReady: true,
    });
});
uploadRoutes.get('/uploads/:id/raw', async (c) => {
    const id = c.req.param('id');
    const meta = await getUploadMeta(id);
    if (!meta)
        return c.json({ error: 'Upload not found.' }, 404);
    const bytes = await getUploadBytes(id);
    if (!bytes)
        return c.json({ error: 'Upload content not found.' }, 404);
    c.header('Content-Type', meta.mimeType);
    c.header('Content-Disposition', `inline; filename="${encodeURIComponent(meta.name)}"`);
    c.header('Cache-Control', 'private, max-age=300');
    return c.body(Buffer.from(bytes));
});
uploadRoutes.post('/uploads/:id/data-url', async (c) => {
    const id = c.req.param('id');
    try {
        const payload = await buildUploadDataUrl(id);
        if (!payload)
            return c.json({ error: 'Upload not found.' }, 404);
        return c.json(payload);
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : 'Failed to build data URL.';
        return c.json({ error: msg }, 400);
    }
});
//# sourceMappingURL=uploads.js.map