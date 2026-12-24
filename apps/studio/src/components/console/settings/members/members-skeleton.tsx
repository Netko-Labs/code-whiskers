import { Skeleton } from '@code-whiskers/ui/components/skeleton'

export function MembersSkeleton() {
  return (
    <div aria-hidden className="flex flex-col border-rule-soft border-y">
      {['w-28', 'w-36', 'w-24'].map((width) => (
        <div
          key={width}
          className="flex items-center gap-3 border-rule-soft border-b py-3 last:border-b-0"
        >
          <Skeleton className="size-8 rounded-full" />
          <div className="flex flex-1 flex-col gap-2.5">
            <Skeleton className={`h-3.5 ${width}`} />
            <Skeleton className="h-3 w-44" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  )
}
