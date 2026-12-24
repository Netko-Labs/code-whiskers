import { Skeleton } from '@code-whiskers/ui/components/skeleton'

export function InstallationsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-3.5 w-72 max-w-full" />
      <div className="flex flex-col border-rule-soft border-t">
        {[0, 1].map((row) => (
          <div
            key={row}
            className="flex items-center gap-3 border-rule-soft border-b py-3 last:border-b-0"
          >
            <Skeleton className="size-8 rounded-md" />
            <div className="flex flex-1 flex-col gap-2.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
