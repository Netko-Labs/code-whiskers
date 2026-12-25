import { Button } from '@code-whiskers/ui/components/button'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { type FailedNavProps, nextFailed } from './lib'

/** From one failure to the next, however many spans lie between them. */
export function FailedNav({ trace, selection }: FailedNavProps) {
  const go = (step: 1 | -1) =>
    selection.select(nextFailed(trace, selection.current, step).span.spanId)

  return (
    <span className="flex items-center gap-0.5 pointer-coarse:gap-4">
      <span className="pr-1 text-severity-error-ink tabular-nums">
        {formatInteger(trace.failed.length)} failed
      </span>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Previous failed span"
        className="text-muted-foreground"
        onClick={() => go(-1)}
      >
        <IconChevronUp stroke={1.75} />
      </Button>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Next failed span"
        className="text-muted-foreground"
        onClick={() => go(1)}
      >
        <IconChevronDown stroke={1.75} />
      </Button>
    </span>
  )
}
