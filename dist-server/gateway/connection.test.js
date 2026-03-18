import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCronCompletionEvents } from './connection.js';
test('does not emit completion events during initial snapshot', () => {
    const jobs = [
        { id: 'daily-report', command: 'report', schedule: '0 9 * * *', lastRunAt: '2026-03-18T09:00:00.000Z', lastStatus: 'ok' },
    ];
    const result = computeCronCompletionEvents({
        jobs,
        previousSnapshots: new Map(),
        suppressInitialEvents: true,
    });
    assert.equal(result.events.length, 0);
    assert.deepEqual(result.nextSnapshots.get('daily-report'), {
        lastRunAt: '2026-03-18T09:00:00.000Z',
        lastStatus: 'ok',
    });
});
test('emits completion event for a new cron job after initialization', () => {
    const jobs = [
        { id: 'daily-report', command: 'report', schedule: '0 9 * * *', lastRunAt: '2026-03-18T09:00:00.000Z', lastStatus: 'ok' },
    ];
    const result = computeCronCompletionEvents({
        jobs,
        previousSnapshots: new Map(),
        suppressInitialEvents: false,
    });
    assert.deepEqual(result.events, [
        {
            event: 'cron.completed',
            payload: {
                jobId: 'daily-report',
                name: undefined,
                agentId: undefined,
                command: 'report',
                schedule: '0 9 * * *',
                status: 'ok',
                lastRunAt: '2026-03-18T09:00:00.000Z',
            },
        },
    ]);
});
test('emits completion event when an existing cron job gets a new run', () => {
    const jobs = [
        { id: 'daily-report', command: 'report', schedule: '0 9 * * *', lastRunAt: '2026-03-18T10:00:00.000Z', lastStatus: 'error' },
    ];
    const result = computeCronCompletionEvents({
        jobs,
        previousSnapshots: new Map([
            ['daily-report', { lastRunAt: '2026-03-18T09:00:00.000Z', lastStatus: 'ok' }],
        ]),
        suppressInitialEvents: false,
    });
    assert.deepEqual(result.events, [
        {
            event: 'cron.completed',
            payload: {
                jobId: 'daily-report',
                name: undefined,
                agentId: undefined,
                command: 'report',
                schedule: '0 9 * * *',
                status: 'error',
                lastRunAt: '2026-03-18T10:00:00.000Z',
            },
        },
    ]);
});
test('supports current gateway cron shape with nested state fields', () => {
    const jobs = [
        {
            id: 'daily-report',
            name: 'A股开盘观察',
            agentId: 'quant-engineer',
            payload: { message: 'report to webchat' },
            schedule: { expr: '0 9 * * *', kind: 'cron', tz: 'Asia/Shanghai' },
            state: {
                lastRunAtMs: Date.parse('2026-03-18T10:00:00.000Z'),
                lastStatus: 'error',
            },
        },
    ];
    const result = computeCronCompletionEvents({
        jobs,
        previousSnapshots: new Map([
            ['daily-report', { lastRunAt: '2026-03-18T09:00:00.000Z', lastStatus: 'ok' }],
        ]),
        suppressInitialEvents: false,
    });
    assert.deepEqual(result.events, [
        {
            event: 'cron.completed',
            payload: {
                jobId: 'daily-report',
                name: 'A股开盘观察',
                agentId: 'quant-engineer',
                command: 'report to webchat',
                schedule: '0 9 * * *',
                status: 'error',
                lastRunAt: '2026-03-18T10:00:00.000Z',
            },
        },
    ]);
});
//# sourceMappingURL=connection.test.js.map