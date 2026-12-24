import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { type FailedNavProps, nextFailed } from './lib'

const STEP =
  'focus-ring flex size-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-surface-hover hover:text-foreground'

/** From one failure to the next, however many spans lie between them. */
export function FailedNav({ trace, selection }: FailedNavProps) {
  const go = (step: 1 | -1) =>
    selection.select(nextFailed(trace, selection.current, step).span.spanId)

  return (
    <span className="flex items-center gap-1">
      <span className="pr-1 text-severity-error-ink tabular-nums">
        {formatInteger(trace.failed.length)} failed
      </span>
      <button
        type="button"
        aria-label="Previous failed span"
        onClick={() => go(-1)}
        className={STEP}
      >
        <IconChevronUp className="size-3.5" stroke={1.75} />
      </button>
      <button type="button" aria-label="Next failed span" onClick={() => go(1)} className={STEP}>
        <IconChevronDown className="size-3.5" stroke={1.75} />
      </button>
    </span>
  )
}
