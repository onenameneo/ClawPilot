import { Hono } from 'hono';
import { discoverAgents, getAgentWorkspace } from '../services/agent-discovery.js';
import { ALLOWED_WORKSPACE_FILES, readWorkspaceFile, writeWorkspaceFile, listMemoryLogs, readMemoryLog, listWorkspaceSkills, listSharedSkills } from '../services/workspace-io.js';
import { getGateway } from '../gateway/connection.js';
import { homedir } from 'node:os';
import { join, resolve, extname } from 'node:path';
import { readFile } from 'node:fs/promises';
export const workspaceRoutes = new Hono();
function parseGatewayFileContent(payload) {
    if (!payload || typeof payload !== 'object')
        return { content: null, missing: false };
    const record = payload;
    if (typeof record.content === 'string')
        return { content: record.content, missing: false };
    const file = record.file;
    if (!file || typeof file !== 'object')
        return { content: null, missing: false };
    const fileRecord = file;
    const missing = fileRecord.missing === true;
    if (typeof fileRecord.content === 'string')
        return { content: fileRecord.content, missing };
    return { content: null, missing };
}
function contentTypeForExt(ext) {
    switch (ext.toLowerCase()) {
        case '.png': return 'image/png';
        case '.jpg':
        case '.jpeg': return 'image/jpeg';
        case '.gif': return 'image/gif';
        case '.webp': return 'image/webp';
        case '.svg': return 'image/svg+xml';
        default: return 'application/octet-stream';
    }
}
// List all agents
workspaceRoutes.get('/agents', async (c) => {
    try {
        const agents = await discoverAgents();
        return c.json({ agents });
    }
    catch (e) {
        return c.json({ error: e.message }, 500);
    }
});
// Get agent detail
workspaceRoutes.get('/agents/:id', async (c) => {
    const agentId = c.req.param('id');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    try {
        const agents = await discoverAgents();
        const agent = agents.find(a => a.id === agentId);
        if (!agent)
            return c.json({ error: 'Agent not found' }, 404);
        // Read persona files
        const soul = await readWorkspaceFile(workspace, 'SOUL.md');
        const user = await readWorkspaceFile(workspace, 'USER.md');
        const agentsMd = await readWorkspaceFile(workspace, 'AGENTS.md');
        const identity = await readWorkspaceFile(workspace, 'IDENTITY.md');
        return c.json({
            ...agent,
            files: {
                'SOUL.md': soul,
                'USER.md': user,
                'AGENTS.md': agentsMd,
                'IDENTITY.md': identity,
            },
        });
    }
    catch (e) {
        return c.json({ error: e.message }, 500);
    }
});
// Read a workspace file
workspaceRoutes.get('/agents/:id/file/:filename', async (c) => {
    const agentId = c.req.param('id');
    const filename = c.req.param('filename');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    if (!ALLOWED_WORKSPACE_FILES.has(filename))
        return c.json({ error: 'File not found or not allowed' }, 404);
    // Prefer gateway-backed file APIs (same pattern as OpenClaw Studio); fallback to local workspace files.
    try {
        const result = await getGateway().call('agents.files.get', { agentId, name: filename });
        const parsed = parseGatewayFileContent(result);
        if (parsed.content !== null)
            return c.json({ filename, content: parsed.content, source: 'gateway' });
        if (parsed.missing)
            return c.json({ error: 'File not found' }, 404);
    }
    catch {
        // fall through to local fallback
    }
    const content = await readWorkspaceFile(workspace, filename);
    if (content === null)
        return c.json({ error: 'File not found or not allowed' }, 404);
    return c.json({ filename, content, source: 'workspace' });
});
// Write a workspace file
workspaceRoutes.put('/agents/:id/file/:filename', async (c) => {
    const agentId = c.req.param('id');
    const filename = c.req.param('filename');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    if (!ALLOWED_WORKSPACE_FILES.has(filename))
        return c.json({ error: 'Write failed or file not allowed' }, 400);
    const body = await c.req.json().catch(() => ({}));
    const content = typeof body.content === 'string' ? body.content : null;
    if (content === null)
        return c.json({ error: 'content must be a string' }, 400);
    try {
        await getGateway().call('agents.files.set', { agentId, name: filename, content });
        return c.json({ ok: true, source: 'gateway' });
    }
    catch {
        const ok = await writeWorkspaceFile(workspace, filename, content);
        if (!ok)
            return c.json({ error: 'Write failed or file not allowed' }, 400);
        return c.json({ ok: true, source: 'workspace' });
    }
});
// List memory logs
workspaceRoutes.get('/agents/:id/memory', async (c) => {
    const agentId = c.req.param('id');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    const mainMemory = await readWorkspaceFile(workspace, 'MEMORY.md');
    const logs = await listMemoryLogs(workspace);
    return c.json({ memory: mainMemory, logs });
});
// Read a specific memory log
workspaceRoutes.get('/agents/:id/memory/:date', async (c) => {
    const agentId = c.req.param('id');
    const date = c.req.param('date');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    const content = await readMemoryLog(workspace, date);
    if (content === null)
        return c.json({ error: 'Log not found' }, 404);
    return c.json({ date, content });
});
// List skills (workspace + shared)
workspaceRoutes.get('/agents/:id/skills', async (c) => {
    const agentId = c.req.param('id');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    const workspaceSkills = await listWorkspaceSkills(workspace);
    const sharedSkills = await listSharedSkills(join(homedir(), '.openclaw'));
    return c.json({
        workspace: workspaceSkills,
        shared: sharedSkills,
    });
});
// Create agent via gateway
workspaceRoutes.post('/agents', async (c) => {
    try {
        const body = await c.req.json();
        const result = await getGateway().call('agents.create', body);
        return c.json(result ?? { ok: true });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Update agent via gateway
workspaceRoutes.patch('/agents/:id', async (c) => {
    try {
        const id = c.req.param('id');
        const body = await c.req.json();
        const result = await getGateway().call('agents.update', { agentId: id, ...body });
        return c.json(result ?? { ok: true });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Delete agent via gateway
workspaceRoutes.delete('/agents/:id', async (c) => {
    try {
        const id = c.req.param('id');
        const result = await getGateway().call('agents.delete', { agentId: id });
        return c.json(result ?? { ok: true });
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// List agent files via gateway
workspaceRoutes.get('/agents/:id/files', async (c) => {
    try {
        const id = c.req.param('id');
        const result = await getGateway().call('agents.files.list', { agentId: id });
        return c.json(result);
    }
    catch (e) {
        return c.json({ error: e.message }, 502);
    }
});
// Resolve and stream agent avatar declared in IDENTITY.md
workspaceRoutes.get('/agents/:id/avatar', async (c) => {
    const agentId = c.req.param('id');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    try {
        const agents = await discoverAgents();
        const agent = agents.find(a => a.id === agentId);
        const avatar = agent?.avatar;
        if (!avatar)
            return c.json({ error: 'Avatar not configured' }, 404);
        if (/^https?:\/\//i.test(avatar)) {
            return c.redirect(avatar, 302);
        }
        if (avatar.startsWith('data:image/')) {
            return c.text(avatar);
        }
        const avatarPath = resolve(workspace, avatar);
        const workspaceRoot = resolve(workspace);
        if (!avatarPath.startsWith(workspaceRoot)) {
            return c.json({ error: 'Invalid avatar path' }, 400);
        }
        const buffer = await readFile(avatarPath);
        c.header('Content-Type', contentTypeForExt(extname(avatarPath)));
        c.header('Cache-Control', 'no-cache');
        return c.body(buffer);
    }
    catch (e) {
        return c.json({ error: e.message }, 500);
    }
});
//# sourceMappingURL=workspace.js.map