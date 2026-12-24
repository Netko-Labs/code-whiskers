import { Button } from '@code-whiskers/ui/components/button'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { countOf, formatInteger } from '@/components/shared/stats'
import { matchingLines, useLogVolume } from '../lib'
import type { LogsStreamFooterProps } from './lib'

export function LogsStreamFooter({ shown, older, explorer }: LogsStreamFooterProps) {
  const { data: volume } = useLogVolume(explorer)
  const total = volume ? matchingLines(volume.buckets, explorer.search.levels) : 0
  const count =
    older.hasMore && total > shown
      ? `${formatInteger(shown)} of ${countOf(total, 'line')}`
      : countOf(shown, 'line')

  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-gutter py-2.5 text-2xs text-muted-foreground">
      <span className="tabular-nums">{count}, newest first</span>
      {(older.hasMore || older.isError) && (
        <span className="flex items-center gap-2">
          {older.isError && 'Older lines did not load.'}
          <Button size="sm" variant="outline" onClick={older.load} disabled={older.isLoading}>
            {older.isLoading && <Spinner className="size-3.5" />}
            {older.isError ? 'Try again' : 'Load older lines'}
          </Button>
        </span>
      )}
    </div>
  )
}
