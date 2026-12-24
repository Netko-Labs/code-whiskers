import { Button } from '@code-whiskers/ui/components/button'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { cn } from '@code-whiskers/ui/lib/utils'
import { LoadNote } from '@/components/shared/empty-state'
import type { ListRestProps } from './lib'

/** How much of a list is on screen, and the way to the rest; silent when all of it is. */
export function ListRest({
  shown,
  total,
  isTotalCapped = false,
  noun,
  hasMore,
  isLoading,
  isError = false,
  onMore,
  className,
}: ListRestProps) {
  if (!hasMore) return null

  return (
    <div className={cn('flex min-h-7 items-center gap-3 text-2xs', className)}>
      <div role="status" className="text-muted-foreground tabular-nums">
        {isError ? (
          <LoadNote>The next page did not load.</LoadNote>
        ) : (
          `${shown.toLocaleString()} of ${total.toLocaleString()}${isTotalCapped ? '+' : ''} ${noun}`
        )}
      </div>
      <Button size="xs" variant="outline" disabled={isLoading} onClick={onMore}>
        {isLoading && <Spinner className="size-3" />}
        {isError ? 'Try again' : 'Show more'}
      </Button>
    </div>
  )
}
