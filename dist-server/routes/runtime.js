import { Hono } from 'hono';
import { getGateway, getGatewayStatus } from '../gateway/connection.js';
export const runtimeRoutes = new Hono();
// Gateway connection status
runtimeRoutes.get('/status', (c) => {
    return c.json({ status: getGatewayStatus() });
});
// Channels
runtimeRoutes.get('/channels', async (c) => {
    try {
        const result = await getGateway().call('channels.status');
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Cron jobs
runtimeRoutes.get('/cron', async (c) => {
    try {
        const result = await getGateway().call('cron.list');
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Usage
runtimeRoutes.get('/usage', async (c) => {
    try {
        const result = await getGateway().call('usage.status');
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Sessions (all or filtered by agent)
runtimeRoutes.get('/sessions', async (c) => {
    try {
        const result = await getGateway().call('sessions.list');
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Agent sessions (filtered)
runtimeRoutes.get('/agents/:agentId/sessions', async (c) => {
    try {
        const agentId = c.req.param('agentId');
        const result = await getGateway().call('sessions.list');
        // Filter sessions by agent ID (session keys contain agent ID)
        const filtered = result.sessions.filter(s => s.key.includes(`:${agentId}:`) || s.key.startsWith(`${agentId}:`));
        return c.json({ sessions: filtered, count: filtered.length });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Chat history for a session
runtimeRoutes.get('/transcript/:sessionKey', async (c) => {
    try {
        const sessionKey = decodeURIComponent(c.req.param('sessionKey'));
        const limit = Number(c.req.query('limit') ?? 50);
        const result = await getGateway().call('chat.history', { sessionKey, limit });
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Models
runtimeRoutes.get('/models', async (c) => {
    try {
        const result = await getGateway().call('models.list');
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
//# sourceMappingURL=runtime.js.map