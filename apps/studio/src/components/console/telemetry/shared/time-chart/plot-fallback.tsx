import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { LoadNote } from '@/components/shared/empty-state'
import type { PlotFallbackProps } from './types'

/** What stands where the marks will be; a failed read never draws an empty chart. */
export function PlotFallback({ isError, onRetry }: PlotFallbackProps) {
  if (!isError) return <Skeleton className="absolute inset-x-0 top-4 bottom-0 rounded-md" />
  return (
    <LoadNote onRetry={onRetry} className="absolute inset-0 items-center justify-center">
      The chart did not load.
    </LoadNote>
  )
}
