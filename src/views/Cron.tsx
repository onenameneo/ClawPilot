import { useCron } from '../hooks/useCron'

export function Cron() {
  const { data: jobs, isLoading, error } = useCron()

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold font-heading text-gray-900 mb-6">Cron Jobs</h1>

      {isLoading && <p className="text-gray-400 text-sm">Loading cron jobs…</p>}
      {error && (
        <p className="text-red-500 text-sm">
          Failed to load: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {jobs && jobs.length === 0 && (
        <p className="text-gray-400 text-sm">No cron jobs scheduled.</p>
      )}

      {jobs && jobs.length > 0 && (
        <div className="space-y-2">
          {jobs.map(job => (
            <div key={job.id} className="bg-white rounded-xl shadow-sm border border-gray-200/60 px-5 py-4">
              <div className="flex items-center gap-4">
                <code className="text-red-600 text-sm font-mono shrink-0">{job.schedule}</code>
                <span className="text-sm text-gray-700 flex-1 min-w-0 truncate">{job.command}</span>
                {job.lastStatus && (
                  <span className={`text-xs shrink-0 ${job.lastStatus === 'ok' ? 'text-emerald-500' : 'text-red-400'}`}>
                    {job.lastStatus}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex gap-4 text-xs text-gray-400">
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
