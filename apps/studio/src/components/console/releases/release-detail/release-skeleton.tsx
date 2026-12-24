import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { DataListSkeleton } from '@/components/shared/data-list'
import { KeyValueSkeleton, Page, PageHeaderSkeleton } from '@/components/shared/page'

/** The page's own shape, so nothing jumps when the release lands. */
export function ReleaseSkeleton() {
  return (
    <Page className="@container">
      <PageHeaderSkeleton />
      <div className="grid gap-x-10 gap-y-8 px-gutter pt-4 @5xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-8">
          {[3, 1, 4].map((rows) => (
            <div key={rows} className="flex flex-col gap-3">
              <Skeleton className="h-4 w-28" />
              <DataListSkeleton rows={rows} isInset />
            </div>
          ))}
        </div>
        <KeyValueSkeleton rows={7} />
      </div>
    </Page>
  )
}
