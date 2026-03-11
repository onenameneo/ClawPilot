import { useCron } from '../hooks/useCron'

export function Cron() {
  const { data: jobs, isLoading, error } = useCron()

  return (
    <div className="page-wrap">
      <h1 className="page-title">Cron Jobs</h1>

      {isLoading && <p className="text-slate-500 text-sm">Loading cron jobs…</p>}
      {error && (
        <p className="text-rose-500 text-sm">
          Failed to load: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {jobs && jobs.length === 0 && (
        <p className="text-slate-500 text-sm">No cron jobs scheduled.</p>
      )}

      {jobs && jobs.length > 0 && (
        <div className="space-y-3">
          {jobs.map(job => (
            <div key={job.id} className="panel-card px-5 py-4">
              <div className="flex items-center gap-4">
                <code className="text-slate-700 text-sm font-mono shrink-0">{job.schedule}</code>
                <span className="text-sm text-slate-800 flex-1 min-w-0 truncate">{job.command}</span>
                {job.lastStatus && (
                  <span className={`text-xs shrink-0 ${job.lastStatus === 'ok' ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {job.lastStatus}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex gap-4 text-xs text-slate-500">
                {job.lastRunAt && <span>Last: {new Date(job.lastRunAt).toLocaleString()}</span>}
                {job.nextRunAt && <span>Next: {new Date(job.nextRunAt).toLocaleString()}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
