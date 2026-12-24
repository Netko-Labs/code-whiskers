import { type ReviewFactsProps, reviewReport } from './lib'

/** What one review took this week, measured by the worker as it ran them. */
export function ReviewFacts({ worker }: ReviewFactsProps) {
  const report = reviewReport(worker)
  const hasReviewed = worker.stores.some(({ table, rows }) => table === 'review' && rows > 0)

  return (
    <div className="flex flex-col gap-x-4 gap-y-1 pt-1 text-ui sm:flex-row">
      <h3 className="m-0 shrink-0 font-medium text-ui sm:w-38">One review</h3>
      {report ? (
        <div className="flex flex-col gap-1">
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-0.5 text-muted-foreground">
            {report.facts.map((fact) => (
              <span key={fact.label}>
                <span className="font-mono text-foreground tabular-nums">{fact.value}</span>{' '}
                {fact.label}
              </span>
            ))}
          </p>
          <p className="m-0 text-pretty text-2xs text-muted-foreground">{report.basis}</p>
        </div>
      ) : (
        <p className="m-0 text-muted-foreground">
          {hasReviewed ? 'None ran in the last 7 days.' : 'No review has run yet.'}
        </p>
      )}
    </div>
  )
}
