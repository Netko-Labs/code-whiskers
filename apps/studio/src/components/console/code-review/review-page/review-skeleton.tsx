import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { DataListSkeleton } from '@/components/shared/data-list'
import { PAGE_COLUMNS, Page, SectionSkeleton } from '@/components/shared/page'

const CARDS = ['first', 'second']

/** The gauge, the findings and the rounds, before any of them is known. */
export function ReviewSkeleton() {
  return (
    <Page className="@container">
      <div aria-hidden className="flex gap-3 px-gutter pt-6 pb-6">
        <Skeleton className="size-16 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 pt-1">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div aria-hidden className={PAGE_COLUMNS}>
        <SectionSkeleton>
          {CARDS.map((card) => (
            <div key={card} className="flex gap-3 py-5">
              <Skeleton className="mt-0.5 size-4 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-1/4" />
                <Skeleton className="h-12 w-full max-w-[72ch]" />
              </div>
            </div>
          ))}
        </SectionSkeleton>
        <SectionSkeleton>
          <DataListSkeleton rows={4} density="auto" isInset />
        </SectionSkeleton>
      </div>
    </Page>
  )
}
