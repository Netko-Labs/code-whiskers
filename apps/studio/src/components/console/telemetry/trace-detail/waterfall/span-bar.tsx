import { cn } from '@code-whiskers/ui/lib/utils'
import { type BarProps, markStyle } from './lib'

const MARK = 'absolute top-1/2 h-2.5 -translate-y-1/2 rounded-[2px] @max-xl/list:h-1.5'

/** When and how long, on the trace's one axis: firm where the span worked itself, pale where it waited. */
export function SpanBar({ time, busy, durationMs, isFailed }: BarProps) {
  return (
    <span
      aria-hidden
      className="relative h-full @max-xl/list:order-3 @max-xl/list:col-span-2 @max-xl/list:ml-3 @max-xl/list:h-2"
    >
      {time && (
        <span
          style={markStyle(time, durationMs)}
          className={cn(MARK, isFailed ? 'bg-severity-error/30' : 'bg-chart-1/30')}
        />
      )}
      {busy.map((part) => (
        <span
          key={part.from}
          style={markStyle(part, durationMs)}
          className={cn(MARK, isFailed ? 'bg-severity-error' : 'bg-chart-1')}
        />
      ))}
    </span>
  )
}
