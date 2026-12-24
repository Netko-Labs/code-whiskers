import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { USAGE_LANES } from './lib'

export function UsageSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      {USAGE_LANES.map(({ kind }) => (
        <div
          key={kind}
          className="flex h-[65px] items-end justify-between gap-6 border-rule-soft border-b pb-2"
        >
          <div className="flex w-36 shrink-0 flex-col gap-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-8 flex-1" />
        </div>
      ))}
    </div>
  )
}
