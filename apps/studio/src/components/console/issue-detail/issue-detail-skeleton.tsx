import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { KeyValueSkeleton, PAGE_COLUMNS, Page, SectionSkeleton } from '@/components/shared/page'
import { ActivitySkeleton } from '../shared/item-activity'
import { EventSkeleton } from './issue-event'
import { TimelineSkeleton } from './issue-timeline'

/** The layout of the page before any of it is known. */
export function IssueDetailSkeleton() {
  return (
    <Page className="@container">
      <div aria-hidden className="flex gap-3 px-gutter pt-6 pb-6">
        <Skeleton className="mt-1 size-5 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex h-7 items-center">
            <Skeleton className="h-5 w-3/5" />
          </span>
          <span className="flex h-5 items-center">
            <Skeleton className="h-3.5 w-2/5" />
          </span>
          <span className="mt-0.5 flex h-5 items-center">
            <Skeleton className="h-3.5 w-1/2" />
          </span>
          <span className="mt-1 flex h-4 items-center">
            <Skeleton className="h-2.5 w-32" />
          </span>
        </div>
      </div>
      <div aria-hidden className={PAGE_COLUMNS}>
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-2">
            <div className="flex min-h-control-sm items-center justify-between">
              <Skeleton className="h-4 w-32" />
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
        <div className="flex min-w-0 flex-col gap-8">
          <SectionSkeleton>
            <ActivitySkeleton />
          </SectionSkeleton>
          <SectionSkeleton>
            <KeyValueSkeleton rows={4} />
          </SectionSkeleton>
        </div>
      </div>
    </Page>
  )
}
