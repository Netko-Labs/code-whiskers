import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { DataGroupHeader, DataListSkeleton } from '@/components/shared/data-list'
import type { MemorySkeletonProps } from './lib'
import { MemoryListHeader } from './memory-list-header'

/** Notes come under the band of their kind, changes to them in one plain list. */
export function MemorySkeleton({ tab }: MemorySkeletonProps) {
  return (
    <>
      {tab !== 'activity' && (
        <>
          <MemoryListHeader tab={tab} />
          <DataGroupHeader label={<Skeleton className="h-3 w-12" />} />
        </>
      )}
      <DataListSkeleton rows={6} density="auto" hasLead={false} />
    </>
  )
}
