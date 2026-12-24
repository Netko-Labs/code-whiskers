import { DataListSkeleton } from '@/components/shared/data-list'
import {
  KeyValueSkeleton,
  PAGE_COLUMNS,
  Page,
  PageHeaderSkeleton,
  SectionSkeleton,
} from '@/components/shared/page'

/** The page's own shape, so nothing jumps when the release lands. */
export function ReleaseSkeleton() {
  return (
    <Page className="@container">
      <PageHeaderSkeleton />
      <div className={PAGE_COLUMNS}>
        <div className="flex min-w-0 flex-col gap-8">
          {[3, 5, 2].map((rows) => (
            <SectionSkeleton key={rows}>
              <DataListSkeleton rows={rows} isInset />
            </SectionSkeleton>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <SectionSkeleton>
            <KeyValueSkeleton rows={4} />
          </SectionSkeleton>
          <SectionSkeleton>
            <KeyValueSkeleton rows={2} />
          </SectionSkeleton>
        </div>
      </div>
    </Page>
  )
}
