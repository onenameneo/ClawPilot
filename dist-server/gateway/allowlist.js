/** Methods the backend is allowed to forward to the gateway */
export const ALLOWED_METHODS = new Set([
    // Read
    'sessions.list',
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
    'config.get',
    'models.list',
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