import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { getEventBus, getGatewayStatus } from '../gateway/connection.js';
export const streamRoutes = new Hono();
streamRoutes.get('/stream', (c) => {
    return streamSSE(c, async (stream) => {
        const bus = getEventBus();
        let seq = 0;
        // Send initial status
        await stream.writeSSE({
            id: String(++seq),
            event: 'gateway.status',
            data: JSON.stringify({ status: getGatewayStatus() }),
        });
        // Forward gateway events
        const onEvent = (evt) => {
            seq++;
            void stream.writeSSE({
                id: String(seq),
                event: evt.event,
                data: JSON.stringify(evt.payload ?? {}),
            });
        };
        // Forward status changes
        const onStatus = (status) => {
            seq++;
            void stream.writeSSE({
                id: String(seq),
                event: 'gateway.status',
                data: JSON.stringify({ status }),
            });
        };
        bus.on('gateway-event', onEvent);
        bus.on('gateway-status', onStatus);
        // Keep-alive ping every 30s
        const keepAlive = setInterval(() => {
            void stream.writeSSE({ event: 'ping', data: '' });
        }, 30_000);
        stream.onAbort(() => {
            bus.off('gateway-event', onEvent);
            bus.off('gateway-status', onStatus);
            clearInterval(keepAlive);
        });
        // Block until aborted
        await new Promise(() => { });
    });
});
//# sourceMappingURL=stream.js.map