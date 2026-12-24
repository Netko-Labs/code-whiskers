import { Skeleton } from '@code-whiskers/ui/components/skeleton'

export function ActivitySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-[26px] rounded-full" />
          <Skeleton className="h-3 flex-1" />
        </div>
      ))}
    </div>
  )
}
