import { Skeleton } from '@code-whiskers/ui/components/skeleton'

/** As tall as the sentence and the week it stands in for. */
export function PreviewSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <span className="flex h-5 items-center">
        <Skeleton className="h-3.5 w-3/5" />
      </span>
      <div className="h-[156px] pt-10 pb-6">
        <Skeleton className="size-full" />
      </div>
    </div>
  )
}
