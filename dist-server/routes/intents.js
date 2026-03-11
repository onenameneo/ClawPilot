import { Hono } from 'hono';
import { getGateway } from '../gateway/connection.js';
import { ALLOWED_METHODS } from '../gateway/allowlist.js';
export const intentRoutes = new Hono();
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