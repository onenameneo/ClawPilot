import WebSocket from 'ws';
import { randomUUID } from 'node:crypto';
const REQUEST_TIMEOUT = 30_000;
export class GatewayWsClient {
    url;
    token;
    ws = null;
    pending = new Map();
    eventHandlers = [];
    reconnectTimer = null;
    reconnectDelay = 1000;
    _status = 'disconnected';
    onStatusChange;
    stopping = false;
    constructor(url, token, opts) {
        this.url = url;
        this.token = token;
        this.onStatusChange = opts?.onStatusChange;
    }
    get status() { return this._status; }
    connect() {
        if (this.ws)
            return;
        this.stopping = false;
        this.setStatus('connecting');
        console.log(`[ws-adapter] Connecting to ${this.url}`);
        // Set origin header to match the gateway host (required by OpenClaw)
        const gatewayOrigin = this.url.replace(/^ws/, 'http').replace(/\/$/, '');
        const ws = new WebSocket(this.url, { headers: { origin: gatewayOrigin } });
        this.ws = ws;
        ws.on('open', () => {
            this.reconnectDelay = 1000;
            console.log('[ws-adapter] WebSocket opened, waiting for connect.challenge...');
        });
        ws.on('message', (data) => {
            let parsed;
            try {
                parsed = JSON.parse(data.toString());
            }
            catch {
                return;
            }
            const frame = parsed;
            if (frame.type === 'event') {
                const evt = parsed;
                if (evt.event === 'connect.challenge') {
                    this.sendConnect();
                    return;
                }
                this.eventHandlers.forEach(h => {
                    try {
                        h({ event: evt.event, payload: evt.payload, seq: evt.seq });
                    }
                    catch { /* ignore */ }
                });
                return;
            }
            if (frame.type === 'res') {
                const res = parsed;
                const pending = this.pending.get(res.id);
                if (!pending)
                    return;
                clearTimeout(pending.timer);
                this.pending.delete(res.id);
                if (res.ok) {
                    pending.resolve(res.payload);
                }
                else {
                    pending.reject(new Error(res.error?.message ?? 'request failed'));
                }
            }
        });
        ws.on('error', (err) => {
            console.error('[ws-adapter] WS error:', err.message);
            this.setStatus('error');
        });
        ws.on('close', () => {
            this.ws = null;
            if (!this.stopping) {
                this.setStatus('error');
                this.scheduleReconnect();
            }
        });
    }
    disconnect() {
        this.stopping = true;
        this.setStatus('disconnected');
        if (this.reconnectTimer)
            clearTimeout(this.reconnectTimer);
        this.ws?.close();
        this.ws = null;
        // Reject all pending requests
        for (const [id, p] of this.pending) {
            clearTimeout(p.timer);
            p.reject(new Error('disconnected'));
            this.pending.delete(id);
        }
    }
    call(method, params) {
        return new Promise((resolve, reject) => {
            if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
                reject(new Error('gateway not connected'));
                return;
            }
            const id = randomUUID();
            const timer = setTimeout(() => {
                this.pending.delete(id);
                reject(new Error(`request timeout: ${method}`));
            }, REQUEST_TIMEOUT);
            this.pending.set(id, { resolve: resolve, reject, timer });
            const frame = { type: 'req', id, method, params };
            this.ws.send(JSON.stringify(frame));
        });
    }
    onEvent(handler) {
        this.eventHandlers.push(handler);
        return () => { this.eventHandlers = this.eventHandlers.filter(h => h !== handler); };
    }
    sendConnect() {
        const params = {
            minProtocol: 3,
            maxProtocol: 3,
            client: {
                id: 'webchat',
                version: '0.2',
                platform: 'node',
                mode: 'webchat',
            },
            role: 'operator',
            scopes: ['operator.admin'],
            auth: { token: this.token },
        };
        this.call('connect', params)
            .then(() => {
            console.log('[ws-adapter] Connected and authenticated');
            this.setStatus('connected');
        })
            .catch((err) => {
            console.error('[ws-adapter] Connect failed:', err.message);
            this.setStatus('error');
            this.ws?.close();
        });
    }
    setStatus(s) {
        this._status = s;
        this.onStatusChange?.(s);
    }
    scheduleReconnect() {
        if (this.stopping)
            return;
        console.log(`[ws-adapter] Reconnecting in ${this.reconnectDelay}ms...`);
        this.reconnectTimer = setTimeout(() => {
            this.reconnectDelay = Math.min(this.reconnectDelay * 1.7, 15000);
            this.connect();
        }, this.reconnectDelay);
    }
}
//# sourceMappingURL=ws-adapter.js.map