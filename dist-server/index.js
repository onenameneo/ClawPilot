import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { config } from './config.js';
import { initGateway } from './gateway/connection.js';
import { runtimeRoutes } from './routes/runtime.js';
import { intentRoutes } from './routes/intents.js';
import { streamRoutes } from './routes/stream.js';
import { workspaceRoutes } from './routes/workspace.js';
import { uploadRoutes } from './routes/uploads.js';
const app = new Hono();
// Middleware
app.use('*', logger());
app.use('*', cors());
// Health check
app.get('/api/health', (c) => c.json({ ok: true, version: '0.2.0' }));
// Routes
app.route('/api/runtime', runtimeRoutes);
app.route('/api/runtime', streamRoutes);
app.route('/api/runtime', uploadRoutes);
app.route('/api/intents', intentRoutes);
app.route('/api/workspace', workspaceRoutes);
// Initialize gateway connection
initGateway();
// Start server
console.log(`[server] Starting on port ${config.port}`);
console.log(`[server] Gateway: ${config.gatewayUrl}`);
console.log(`[server] Workspace: ${config.workspaceRoot}`);
serve({ fetch: app.fetch, port: config.port });
console.log(`[server] Listening on http://localhost:${config.port}`);
//# sourceMappingURL=index.js.map