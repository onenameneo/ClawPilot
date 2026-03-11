import { Hono } from 'hono';
import { discoverAgents, getAgentWorkspace } from '../services/agent-discovery.js';
import { readWorkspaceFile, writeWorkspaceFile, listMemoryLogs, readMemoryLog, listWorkspaceSkills, listSharedSkills } from '../services/workspace-io.js';
import { homedir } from 'node:os';
import { join } from 'node:path';
export const workspaceRoutes = new Hono();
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
    const content = await readWorkspaceFile(workspace, filename);
    if (content === null)
        return c.json({ error: 'File not found or not allowed' }, 404);
    return c.json({ filename, content });
});
// Write a workspace file
workspaceRoutes.put('/agents/:id/file/:filename', async (c) => {
    const agentId = c.req.param('id');
    const filename = c.req.param('filename');
    const workspace = getAgentWorkspace(agentId);
    if (!workspace)
        return c.json({ error: 'Agent not found' }, 404);
    const body = await c.req.json();
    const ok = await writeWorkspaceFile(workspace, filename, body.content);
    if (!ok)
        return c.json({ error: 'Write failed or file not allowed' }, 400);
    return c.json({ ok: true });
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
//# sourceMappingURL=workspace.js.map