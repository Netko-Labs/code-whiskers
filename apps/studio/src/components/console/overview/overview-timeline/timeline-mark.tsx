import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { BAR_FILL, barOf, markOf, type TimelineMarkProps } from '../lib'

/** A bar grows from the part that matters: red stands on the baseline, so columns compare. */
function ErrorBar({ bucket, peak }: Omit<TimelineMarkProps, 'lane'>) {
  const { fresh, known } = barOf(bucket, peak)
  if (bucket.events === 0) return null
  return (
    <span className="absolute inset-x-px top-4 bottom-0 flex flex-col justify-end md:inset-x-0.5">
      {known > 0 && (
        <span
          style={{ height: `max(2px, ${known}%)` }}
          className={cn('shrink-0 rounded-t-[2px]', BAR_FILL.known)}
        />
      )}
      {fresh > 0 && (
        <span
          style={{ height: `max(3px, ${fresh}%)` }}
          className={cn('shrink-0', known === 0 && 'rounded-t-[2px]', BAR_FILL.fresh)}
        />
      )}
    </span>
  )
}

export function TimelineMark({ lane, bucket, peak }: TimelineMarkProps) {
  if (lane === 'errors') return <ErrorBar bucket={bucket} peak={peak} />
  const mark = markOf(lane, bucket)
  if (!mark) return null
  if (mark.kind === 'ring') {
    return <StateRing {...mark.ring} label={undefined} size="sm" className="bg-background" />
  }
  return (
    <span
      className={cn(
        mark.size,
        lane === 'deploys'
          ? 'rotate-45 rounded-[1px] bg-foreground'
          : 'rounded-full bg-foreground/55',
      )}
    />
  )
}
