import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { patternFilter } from '../../shared/log-pattern'
import { formatClock, formatDayName } from '../../shared/telemetry-time'
import { PATTERN_INDENT, type PatternRowDetailProps } from './lib'

/** The newest lines of the shape as they were written, and the way to all of them. */
export function PatternRowDetail({ pattern, explorer }: PatternRowDetailProps) {
  return (
    <div className={cn('flex flex-col gap-3 pb-4 @max-2xl/list:pl-gutter', PATTERN_INDENT)}>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 font-mono text-xs leading-5">
        {pattern.samples.map((sample, index) => (
          <li key={index} className="flex gap-x-4 @max-2xl/list:flex-col">
            <time
              dateTime={sample.timestamp.toISOString()}
              className="shrink-0 text-muted-foreground tabular-nums"
            >
              {formatDayName(sample.timestamp)}, {formatClock(sample.timestamp)}
            </time>
            <span className="min-w-0 break-words text-foreground">{sample.message}</span>
          </li>
        ))}
      </ul>
      <span>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            explorer.update({
              ...patternFilter({ ...pattern, sample: pattern.samples[0]?.message }),
              view: undefined,
            })
          }
        >
          Show these lines
        </Button>
      </span>
    </div>
  )
}
