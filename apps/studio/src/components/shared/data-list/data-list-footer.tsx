import { Button } from '@code-whiskers/ui/components/button'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { cn } from '@code-whiskers/ui/lib/utils'
import { LoadNote, RETRY_LABEL } from '@/components/shared/empty-state'
import { type DataListFooterProps, type LoadMoreProps, useFirstLoaded } from './lib'

function LoadMore({ more, isFailed }: LoadMoreProps) {
  const goOnFrom = useFirstLoaded()
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={more.isLoading}
      onClick={({ currentTarget }) => {
        goOnFrom(currentTarget)
        more.onMore()
      }}
      className="text-foreground"
    >
      {more.isLoading && <Spinner className="size-3" />}
      {isFailed ? RETRY_LABEL : (more.label ?? 'Load more')}
    </Button>
  )
}

/** The end of a list: how much of it is on screen and the way to the rest, or what to know of it. */
export function DataListFooter({ children, more, isInset = false }: DataListFooterProps) {
  const isFailed = more ? more.isError && !more.isLoading : false

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 text-2xs text-faint',
        isInset ? 'min-h-7' : 'px-gutter py-3',
      )}
    >
      <div role="status" className="text-pretty tabular-nums">
        {more && isFailed ? (
          <LoadNote className="text-2xs">The next {more.noun} did not load.</LoadNote>
        ) : (
          children
        )}
      </div>
      {more && <LoadMore more={more} isFailed={isFailed} />}
    </div>
  )
}
