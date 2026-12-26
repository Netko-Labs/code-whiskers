import { DataListSkeleton } from '@/components/shared/data-list'
import { KeyValueSkeleton, SectionSkeleton } from '@/components/shared/page'
import { ActivitySkeleton } from '../../shared/item-activity'
import { ISSUE_RAIL } from '../lib'

export function IssueRailSkeleton() {
  return (
    <div aria-hidden className={ISSUE_RAIL}>
      <div className="flex min-w-0 flex-col gap-8">
        <SectionSkeleton>
          <DataListSkeleton rows={2} density="auto" hasLead={false} isInset />
        </SectionSkeleton>
        <SectionSkeleton>
          <ActivitySkeleton />
        </SectionSkeleton>
      </div>
      <SectionSkeleton>
        <KeyValueSkeleton rows={4} />
      </SectionSkeleton>
    </div>
  )
}
