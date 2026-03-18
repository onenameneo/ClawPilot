import test from 'node:test'
import assert from 'node:assert/strict'
import type { CronJob } from '../types/openclaw'
import {
  computeCronNotificationEvents,
  formatCronNotificationBody,
  type CronNotificationSnapshot,
} from './cronNotifications'

test('suppresses notifications during initial cron snapshot', () => {
  const jobs: CronJob[] = [
    {
      id: 'daily-report',
      schedule: '0 9 * * *',
      command: 'report',
      lastRunAt: '2026-03-18T09:00:00.000Z',
      lastStatus: 'ok',
    },
  ]

  const result = computeCronNotificationEvents({
    jobs,
    previousSnapshots: new Map<string, CronNotificationSnapshot>(),
    suppressInitialEvents: true,
  })

  assert.equal(result.events.length, 0)
  assert.deepEqual(result.nextSnapshots.get('daily-report'), {
    lastRunAt: '2026-03-18T09:00:00.000Z',
    lastStatus: 'ok',
  })
})

test('emits notification for a new job completion after initialization', () => {
  const jobs: CronJob[] = [
    {
      id: 'daily-report',
      schedule: '0 9 * * *',
      command: 'report',
      lastRunAt: '2026-03-18T09:00:00.000Z',
      lastStatus: 'ok',
    },
  ]

  const result = computeCronNotificationEvents({
    jobs,
    previousSnapshots: new Map<string, CronNotificationSnapshot>(),
    suppressInitialEvents: false,
  })

  assert.deepEqual(result.events, [
    {
      jobId: 'daily-report',
      name: undefined,
      agentId: undefined,
      command: 'report',
      status: 'ok',
      lastRunAt: '2026-03-18T09:00:00.000Z',
    },
  ])
})

test('emits notification when an existing job gets a new run', () => {
  const jobs: CronJob[] = [
    {
      id: 'daily-report',
      schedule: '0 9 * * *',
      command: 'report',
      lastRunAt: '2026-03-18T10:00:00.000Z',
      lastStatus: 'error',
    },
  ]

  const result = computeCronNotificationEvents({
    jobs,
    previousSnapshots: new Map<string, CronNotificationSnapshot>([
      ['daily-report', { lastRunAt: '2026-03-18T09:00:00.000Z', lastStatus: 'ok' }],
    ]),
    suppressInitialEvents: false,
  })

  assert.deepEqual(result.events, [
    {
      jobId: 'daily-report',
      name: undefined,
      agentId: undefined,
      command: 'report',
      status: 'error',
      lastRunAt: '2026-03-18T10:00:00.000Z',
    },
  ])
})

test('uses name, agent, and local time in notification body', () => {
  assert.equal(
    formatCronNotificationBody({
      name: 'A股开盘观察',
      agentId: 'quant-engineer',
      command: 'very long command that should not be used',
      lastRunAt: '2026-03-18T01:30:00.000Z',
    }),
    'A股开盘观察 · quant-engineer · 09:30',
  )
})
