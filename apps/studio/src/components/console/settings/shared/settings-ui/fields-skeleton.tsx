import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import type { FieldsSkeletonProps } from './lib'

const WIDTHS = ['w-24', 'w-16', 'w-32', 'w-20'] as const

export function FieldsSkeleton({ rows }: FieldsSkeletonProps) {
  return (
    <div aria-hidden className="flex flex-col">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-2 border-rule-soft border-b py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-col gap-2">
            <Skeleton className={`h-3.5 ${WIDTHS[index % WIDTHS.length]}`} />
            <Skeleton className="h-3 w-52 max-w-full" />
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-64">
            <Skeleton className="h-control w-full rounded-lg" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      ))}
    </div>
  )
}
