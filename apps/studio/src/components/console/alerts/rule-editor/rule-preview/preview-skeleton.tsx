import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { DataListSkeleton } from '@/components/shared/data-list'

/** As tall as what most rules answer: a sentence, the week, and two things it told you about. */
export function PreviewSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <span className="flex h-5 items-center">
        <Skeleton className="h-3.5 w-3/5" />
      </span>
      <div className="h-[156px] pt-10 pb-6">
        <Skeleton className="size-full" />
      </div>
      <DataListSkeleton rows={2} density="compact" hasLead={false} isInset />
    </div>
  )
}
