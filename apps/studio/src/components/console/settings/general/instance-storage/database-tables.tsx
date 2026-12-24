import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { Fold, Unanswered } from '../../../shared/settings-ui'
import { type DatabaseTablesProps, formatBytes, storeRowsOf } from './lib'
import { StoreTable } from './store-table'

export function DatabaseTables({ database, isInitiallyOpen }: DatabaseTablesProps) {
  const { name, size, isLoading, isError, retry } = database

  if (isError) {
    return (
      <Unanswered
        title={`${name} did not answer`}
        description="What its database holds is unknown until it does."
        onRetry={retry}
      />
    )
  }
  if (isLoading || !size) {
    return (
      <div
        aria-hidden
        className="flex h-11 items-center justify-between border-rule-soft border-b last:border-b-0"
      >
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
    )
  }
  return (
    <div className="border-rule-soft border-b last:border-b-0">
      <Fold
        label={name}
        summary={
          <span className="font-mono text-foreground tabular-nums">
            {formatBytes(size.databaseBytes)}
          </span>
        }
        isInitiallyOpen={isInitiallyOpen}
      >
        <StoreTable rows={storeRowsOf(size)} />
      </Fold>
    </div>
  )
}
