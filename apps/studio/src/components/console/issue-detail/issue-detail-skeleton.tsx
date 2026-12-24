import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { KeyValueSkeleton, Page } from '@/components/shared/page'
import { EventSkeleton } from './issue-event'
import { ActivitySkeleton } from './issue-rail'
import { TimelineSkeleton } from './issue-timeline'

/** The layout of the page before any of it is known. */
export function IssueDetailSkeleton() {
  return (
    <Page className="@container">
      <div aria-hidden className="flex gap-3 px-gutter pt-6 pb-6">
        <Skeleton className="mt-1 size-5 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      <div
        aria-hidden
        className="grid gap-x-12 gap-y-8 px-gutter pb-10 @5xl:grid-cols-[minmax(0,1fr)_280px] @6xl:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-3">
            <div className="flex h-7 items-end justify-between">
              <Skeleton className="mb-0.5 h-4 w-32" />
              <Skeleton className="h-control-sm w-20" />
            </div>
            <TimelineSkeleton />
          </div>
          <div className="flex flex-col gap-6">
            <div className="flex h-11 items-center justify-between border-border border-b">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-6 w-40" />
            </div>
            <EventSkeleton />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-8 @5xl:pt-2">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-24" />
            <ActivitySkeleton />
          </div>
          <KeyValueSkeleton rows={4} />
        </div>
      </div>
    </Page>
  )
}
