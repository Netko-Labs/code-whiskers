import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import {
  type PageHeaderSkeletonProps,
  type SectionSkeletonProps,
  SKELETON_WIDTHS,
  type SkeletonRowsProps,
} from './lib'

/** Line for line as tall as the `PageHeader` that takes its place. */
export function PageHeaderSkeleton({
  hasLead = true,
  hasDescription = true,
  hasMeta = true,
}: PageHeaderSkeletonProps) {
  return (
    <div aria-hidden className="flex gap-3 px-gutter pt-6 pb-4">
      {hasLead && <Skeleton className="mt-1 size-5 shrink-0 rounded-full" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex h-7 items-center">
          <Skeleton className="h-5 w-56 max-w-full" />
        </span>
        {hasDescription && (
          <span className="flex h-5 items-center">
            <Skeleton className="h-3.5 w-96 max-w-full" />
          </span>
        )}
        {hasMeta && (
          <span className="mt-1 flex h-4 items-center">
            <Skeleton className="h-2.5 w-40" />
          </span>
        )}
      </div>
    </div>
  )
}

/** A `Section` before its words are known: the same heading line, so what follows does not move. */
export function SectionSkeleton({ children, className }: SectionSkeletonProps) {
  return (
    <div aria-hidden className={cn('flex min-w-0 flex-col gap-2', className)}>
      <div className="flex min-h-control-sm items-center">
        <Skeleton className="h-4 w-28" />
      </div>
      {children}
    </div>
  )
}

export function KeyValueSkeleton({ rows = 5, className }: SkeletonRowsProps) {
  return (
    <div aria-hidden className={cn('flex flex-col gap-4 py-[7px]', className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="grid grid-cols-[112px_1fr] gap-3">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className={cn('h-3.5', SKELETON_WIDTHS[index % SKELETON_WIDTHS.length])} />
        </div>
      ))}
    </div>
  )
}

export function PanelSkeleton({ rows = 3, className }: SkeletonRowsProps) {
  return (
    <div
      aria-hidden
      className={cn('flex flex-col gap-3 rounded-xl border border-border p-4', className)}
    >
      <Skeleton className="h-4 w-32" />
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton
          key={index}
          className={cn('h-3.5', SKELETON_WIDTHS[index % SKELETON_WIDTHS.length])}
        />
      ))}
    </div>
  )
}
