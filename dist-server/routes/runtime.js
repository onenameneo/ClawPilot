import { Hono } from 'hono';
import { getGateway, getGatewayStatus } from '../gateway/connection.js';
export const runtimeRoutes = new Hono();
const TASK_HINT_RE = /(cron|schedule|scheduled|timer|heartbeat|job|task|workflow|automation|定时|任务|调度|计划)/i;
const SYSTEM_HINT_RE = /(system|daemon|internal|infra|gateway|monitor|healthcheck)/i;
function resolveAgentIdFromSessionKey(key) {
    const trimmed = key.trim();
    if (!trimmed)
        return null;
    // Canonical OpenClaw keys: agent:<agentId>:<sessionId|main>
    if (trimmed.startsWith('agent:')) {
        const parts = trimmed.split(':');
        return parts.length >= 2 && parts[1] ? parts[1] : null;
    }
    // Legacy keys: <agentId>:<sessionId>
    const firstColon = trimmed.indexOf(':');
    if (firstColon > 0)
        return trimmed.slice(0, firstColon);
    return null;
}
function resolveAgentId(record, key) {
    // Prefer explicit agentId from gateway response
    const explicit = record.agentId;
    if (typeof explicit === 'string' && explicit.trim())
        return explicit.trim();
    return resolveAgentIdFromSessionKey(key);
}
function parseBucket(value) {
    if (value === 'chat' || value === 'task' || value === 'all')
        return value;
    return 'all';
}
function parseLimit(value) {
    const n = Number(value ?? 50);
    if (!Number.isFinite(n) || n <= 0)
        return 50;
    return Math.max(1, Math.min(Math.floor(n), 100));
}
function encodeCursor(updatedAt, key) {
    return Buffer.from(JSON.stringify({ updatedAt, key }), 'utf8').toString('base64url');
}
function decodeCursor(raw) {
    if (!raw)
        return null;
    try {
        const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
        if (typeof parsed.updatedAt !== 'number' || !Number.isFinite(parsed.updatedAt))
            return null;
        if (typeof parsed.key !== 'string' || !parsed.key.trim())
            return null;
        return { updatedAt: parsed.updatedAt, key: parsed.key.trim() };
    }
    catch {
        return null;
    }
}
function getString(record, key) {
    const value = record[key];
    return typeof value === 'string' ? value.trim() : '';
}
function getUpdatedAt(record) {
    const value = record.updatedAt;
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
function resolveSessionCategory(record) {
    const explicit = getString(record, 'category');
    if (explicit === 'chat' || explicit === 'task' || explicit === 'system')
        return explicit;
    const origin = record.origin;
    const originRecord = origin && typeof origin === 'object' ? origin : null;
    const signal = [
        getString(record, 'kind'),
        getString(record, 'chatType'),
        originRecord ? getString(originRecord, 'provider') : '',
        originRecord ? getString(originRecord, 'surface') : '',
        originRecord ? getString(originRecord, 'label') : '',
        getString(record, 'displayName'),
        getString(record, 'lastChannel'),
        getString(record, 'key'),
    ]
        .filter(Boolean)
        .join(' ');
    if (TASK_HINT_RE.test(signal))
        return 'task';
    if (SYSTEM_HINT_RE.test(signal))
        return 'system';
    return 'chat';
}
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
        const msg = e.message;
        console.error('[runtime] channels.status failed:', msg);
        return c.json({ error: msg }, 502);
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
function periodToDays(period) {
    if (period === 'today')
        return 1;
    if (period === '7d')
        return 7;
    if (period === '30d')
        return 30;
    const match = /^(\d+)d$/.exec(period);
    return match ? Number(match[1]) : 7;
}
function formatDateStr(ms) {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
function periodToDateRange(period) {
    const days = periodToDays(period);
    const now = new Date();
    const endMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const startMs = endMs - (days - 1) * 86400000;
    return { startDate: formatDateStr(startMs), endDate: formatDateStr(endMs), days };
}
// Enhanced usage — merges sessions.usage (primary) + usage.cost (fallback)
runtimeRoutes.get('/usage/enhanced', async (c) => {
    try {
        const period = c.req.query('period') ?? '7d';
        const { startDate, endDate, days } = periodToDateRange(period);
        const [sessionsResult, costResult] = await Promise.all([
            getGateway().call('sessions.usage', {
                startDate,
                endDate,
                limit: 1000,
                includeContextWeight: true,
            }).catch((e) => {
                console.error('[runtime] sessions.usage failed:', e.message);
                return null;
            }),
            getGateway().call('usage.cost', { startDate, endDate, days }).catch((e) => {
                console.error('[runtime] usage.cost failed:', e.message);
                return null;
            }),
        ]);
        return c.json({ sessions: sessionsResult, cost: costResult, period, startDate, endDate });
    }
    catch (e) {
        const msg = e.message;
        console.error('[runtime] usage.enhanced failed:', msg);
        return c.json({ error: msg }, 502);
    }
});
// Session-level usage
runtimeRoutes.get('/usage/sessions', async (c) => {
    try {
        const period = c.req.query('period') ?? '30d';
        const { startDate, endDate } = periodToDateRange(period);
        const limit = Number(c.req.query('limit') ?? 50);
        const result = await getGateway().call('sessions.usage', { startDate, endDate, limit });
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Sessions (all or filtered by agent)
runtimeRoutes.get('/sessions', async (c) => {
    try {
        const result = await getGateway().call('sessions.list', {
            includeGlobal: true,
            includeUnknown: true,
            includeDerivedTitles: true,
        });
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
        const bucket = parseBucket(c.req.query('bucket'));
        const limit = parseLimit(c.req.query('limit'));
        const cursor = decodeCursor(c.req.query('cursor'));
        const result = await getGateway().call('sessions.list', {
            includeGlobal: true,
            includeUnknown: true,
            includeDerivedTitles: true,
            agentId: agentId,
        });
        const sessions = Array.isArray(result.sessions) ? result.sessions : [];
        // Filter sessions by exact parsed agent ID (avoid accidental matches like agentId=main).
        const filtered = sessions
            .map((s) => {
            const key = getString(s, 'key');
            const category = resolveSessionCategory(s);
            return {
                record: { ...s, key, category },
                key,
                category,
                updatedAt: getUpdatedAt(s),
                agentKey: resolveAgentId(s, key),
            };
        })
            .filter((s) => s.agentKey === agentId);
        const counts = {
            chat: filtered.filter((s) => s.category === 'chat').length,
            task: filtered.filter((s) => s.category !== 'chat').length,
            total: filtered.length,
        };
        const bucketFiltered = filtered.filter((s) => {
            if (bucket === 'chat')
                return s.category === 'chat';
            if (bucket === 'task')
                return s.category !== 'chat';
            return true;
        });
        bucketFiltered.sort((a, b) => {
            if (b.updatedAt !== a.updatedAt)
                return b.updatedAt - a.updatedAt;
            return a.key.localeCompare(b.key);
        });
        const afterCursor = bucketFiltered.filter((s) => {
            if (!cursor)
                return true;
            if (s.updatedAt < cursor.updatedAt)
                return true;
            if (s.updatedAt > cursor.updatedAt)
                return false;
            return s.key > cursor.key;
        });
        const pageWithExtra = afterCursor.slice(0, limit + 1);
        const hasMore = pageWithExtra.length > limit;
        const page = hasMore ? pageWithExtra.slice(0, limit) : pageWithExtra;
        const nextCursor = hasMore ? encodeCursor(page[page.length - 1].updatedAt, page[page.length - 1].key) : null;
        return c.json({
            sessions: page.map((s) => s.record),
            count: bucketFiltered.length,
            counts,
            nextCursor,
        });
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
// System health (gateway)
runtimeRoutes.get('/health', async (c) => {
    try {
        const [health, modelsResult, presence] = await Promise.all([
            getGateway().call('health').catch(() => ({ ok: false })),
            getGateway().call('models.list').catch(() => ({ models: [] })),
            getGateway().call('system-presence').catch(() => ({ clients: [] })),
        ]);
        return c.json({ ...health, models: modelsResult, presence });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Skills status + bins
runtimeRoutes.get('/skills', async (c) => {
    try {
        const [status, bins] = await Promise.all([
            getGateway().call('skills.status').catch(() => ({ ok: false })),
            getGateway().call('skills.bins').catch(() => ({ bins: [] })),
        ]);
        return c.json({ ...status, ...bins });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Approval policy - get
runtimeRoutes.get('/approvals/policy', async (c) => {
    try {
        const result = await getGateway().call('exec.approvals.get');
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Approval policy - set
runtimeRoutes.post('/approvals/policy', async (c) => {
    try {
        const body = await c.req.json();
        const result = await getGateway().call('exec.approvals.set', body);
        return c.json(result ?? { ok: true });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Cron run history
runtimeRoutes.get('/cron/:jobId/runs', async (c) => {
    try {
        const jobId = c.req.param('jobId');
        const result = await getGateway().call('cron.runs', { jobId });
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