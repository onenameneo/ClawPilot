/** Methods the backend is allowed to forward to the gateway */
export const ALLOWED_METHODS = new Set([
    // Read
    'sessions.list',
    'sessions.reset',
    'sessions.delete',
    'sessions.remove',
    'chat.history',
    'channels.status',
    'channels.list',
    'cron.list',
    'cron.status',
    'cron.runs',
    'usage.status',
    'gateway.status',
    'tools.catalog',
    'skills.bins',
    'models.list',
    'agents.files.get',
    'agents.files.set',
    // --- new: usage ---
    'sessions.usage',
    'usage.cost',
    // --- new: health ---
    'health',
    'models.status',
    'system-presence',
    // --- new: agent CRUD ---
    'agents.list',
    'agents.create',
    'agents.update',
    'agents.delete',
    'agents.files.list',
    // --- new: skills ---
    'skills.status',
    'skills.install',
    'skills.update',
    'skills.uninstall',
    // --- new: approvals ---
    'exec.approvals.get',
    'exec.approvals.set',
    // --- new: chat abort ---
    'chat.abort',
    // Mutate
    'chat.send',
    'chat.inject',
    'agent.run',
    'cron.add',
    'cron.update',
    'cron.remove',
    'cron.run',
    'exec.approval.resolve',
]);
//# sourceMappingURL=allowlist.js.map