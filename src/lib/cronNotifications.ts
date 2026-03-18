import type { CronJob } from '../types/openclaw'

export type CronNotificationSnapshot = {
  lastRunAt?: string
  lastStatus?: CronJob['lastStatus']
}

export type CronNotificationEvent = {
  jobId: string
  name?: string
  agentId?: string
  command: string
  status: string
  lastRunAt: string
}

function formatTime(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Shanghai',
  }).format(date)
}

function shortenCommand(command: string): string {
  const firstLine = command.split('\n')[0]?.trim() ?? ''
  if (!firstLine) return '定时任务'
  return firstLine.length > 48 ? `${firstLine.slice(0, 48).trimEnd()}...` : firstLine
}

export function formatCronNotificationBody(job: {
  name?: string
  agentId?: string
  command: string
  lastRunAt?: string
}): string {
  const parts = [
    job.name?.trim() || shortenCommand(job.command),
    job.agentId?.trim() || '',
    job.lastRunAt ? formatTime(job.lastRunAt) ?? '' : '',
  ].filter(Boolean)
  return parts.join(' · ')
}

export function computeCronNotificationEvents(opts: {
  jobs: CronJob[]
  previousSnapshots: Map<string, CronNotificationSnapshot>
  suppressInitialEvents: boolean
}): {
  events: CronNotificationEvent[]
  nextSnapshots: Map<string, CronNotificationSnapshot>
} {
  const { jobs, previousSnapshots, suppressInitialEvents } = opts
  const events: CronNotificationEvent[] = []
  const nextSnapshots = new Map(previousSnapshots)

  for (const job of jobs) {
    const prev = previousSnapshots.get(job.id)
    const hasNewCompletion = !!job.lastRunAt && job.lastRunAt !== prev?.lastRunAt

    if (hasNewCompletion && !suppressInitialEvents) {
      events.push({
        jobId: job.id,
        name: job.name,
        agentId: job.agentId,
        command: job.command,
        status: job.lastStatus ?? 'ok',
        lastRunAt: job.lastRunAt!,
      })
    }

    nextSnapshots.set(job.id, {
      lastRunAt: job.lastRunAt,
      lastStatus: job.lastStatus,
    })
  }

  return { events, nextSnapshots }
}
