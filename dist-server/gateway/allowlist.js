/** Methods the backend is allowed to forward to the gateway */
export const ALLOWED_METHODS = new Set([
    // Read — sessions
    'sessions.list',
    'sessions.preview',
    'sessions.resolve',
    'sessions.reset',
    'sessions.delete',
    'sessions.remove',
    'sessions.compact',
    'sessions.patch',
    // Read — chat
    'chat.history',
    // Read — channels
    'channels.status',
    'channels.logout',
    // Read — cron
    'cron.list',
    'cron.status',
    'cron.runs',
    // Read — usage & cost
    'usage.status',
    'usage.cost',
    'sessions.usage',
    'sessions.usage.timeseries',
    'sessions.usage.logs',
    // Read — health & status
    'health',
    'status',
    'system-presence',
    // Read — models & tools
    'models.list',
    'tools.catalog',
    // Read — agents
    'agents.list',
    'agents.files.list',
    'agents.files.get',
    // Read — skills
    'skills.status',
    'skills.bins',
    // Read — approvals
    'exec.approvals.get',
    // Write — agents
    'agents.create',
    'agents.update',
    'agents.delete',
    'agents.files.set',
    // Write — skills
    'skills.install',
    'skills.update',
    'skills.uninstall',
    // Write — chat
    'chat.send',
    'chat.inject',
    'chat.abort',
    // Write — agent runs
    'agent.run',
    // Write — cron
    'cron.add',
    'cron.update',
    'cron.remove',
    'cron.run',
    // Write — approvals
    'exec.approvals.set',
    'exec.approval.resolve',
]);
//# sourceMappingURL=allowlist.js.map