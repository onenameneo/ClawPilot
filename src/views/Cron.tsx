import { useCron } from '../hooks/useCron'

export function Cron() {
  const { data: jobs, isLoading, error } = useCron()

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold mb-6">Cron Jobs</h1>

      {isLoading && <p className="text-gray-400 text-sm">Loading cron jobs…</p>}
      {error && (
        <p className="text-red-400 text-sm">
          Failed to load: {error instanceof Error ? error.message : String(error)}
        </p>
      )}

      {jobs && jobs.length === 0 && (
        <p className="text-gray-500 text-sm">No cron jobs scheduled.</p>
      )}

      {jobs && jobs.length > 0 && (
        <div className="space-y-2">
          {jobs.map(job => (
            <div key={job.id} className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3">
              <div className="flex items-center gap-4">
                <code className="text-orange-300 text-sm font-mono shrink-0">{job.schedule}</code>
                <span className="text-sm text-gray-200 flex-1 min-w-0 truncate">{job.command}</span>
                {job.lastStatus && (
                  <span className={`text-xs shrink-0 ${job.lastStatus === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
                    {job.lastStatus}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex gap-4 text-xs text-gray-500">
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
