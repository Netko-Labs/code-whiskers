import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import type { PaneUnavailableProps } from './lib'

export function PaneUnavailable({ status, onRetry }: PaneUnavailableProps) {
  if (status === 'missing') {
    return (
      <p className="m-0 text-muted-foreground text-ui">
        Whiskers has no reviews of this pull request any more.
      </p>
    )
  }
  if (status === 'failed') {
    return <LoadNote onRetry={onRetry}>The review did not load.</LoadNote>
  }
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      </div>
      <DataListSkeleton rows={3} density="auto" isInset />
    </div>
  )
}
