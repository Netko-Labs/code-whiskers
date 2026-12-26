import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import type { BriefLineProps } from '../lib'

const LINE =
  'grid gap-x-6 gap-y-1 border-rule-soft border-t py-3 text-ui first:border-t-0 @2xl:grid-cols-[128px_minmax(0,1fr)]'

/** One thing to know, under its name in a narrow page and beside it in a wide one. */
export function BriefLine({ label, children }: BriefLineProps) {
  return (
    <div className={LINE}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="m-0 flex min-w-0 flex-col gap-2">{children}</dd>
    </div>
  )
}

/** Holds the place of a line that is still asked for, so nothing under it moves when it comes. */
export function BriefLineSkeleton() {
  return (
    <div aria-hidden className={LINE}>
      <dt className="flex h-lh items-center">
        <Skeleton className="h-3 w-20" />
      </dt>
      <dd className="m-0 flex h-lh items-center">
        <Skeleton className="h-3 w-2/3" />
      </dd>
    </div>
  )
}
