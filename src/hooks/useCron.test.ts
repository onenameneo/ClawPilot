import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCronJobs } from './useCron'

test('normalizes current gateway cron shape with nested fields', () => {
  const jobs = normalizeCronJobs([
    {
      id: 'daily-report',
      name: 'A股开盘观察',
      schedule: { expr: '30 9 * * 1-5', kind: 'cron', tz: 'Asia/Shanghai' },
      payload: { message: 'report to webchat' },
      state: {
        lastRunAtMs: Date.parse('2026-03-18T09:30:00.015Z'),
        lastStatus: 'error',
        nextRunAtMs: Date.parse('2026-03-19T09:30:00.000Z'),
      },
    },
  ])

  assert.deepEqual(jobs, [
    {
      id: 'daily-report',
      name: 'A股开盘观察',
      agentId: undefined,
      schedule: '30 9 * * 1-5',
      command: 'report to webchat',
      lastRunAt: '2026-03-18T09:30:00.015Z',
      lastStatus: 'error',
      nextRunAt: '2026-03-19T09:30:00.000Z',
    },
  ])
})
