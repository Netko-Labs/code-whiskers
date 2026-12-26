import { formatClock, formatDayName } from '../../telemetry/shared/telemetry-time'
import type { PatternSamplesProps } from './types'

/** The newest lines of a pattern as they were written. In a narrow list the time goes above. */
export function PatternSamples({ samples }: PatternSamplesProps) {
  return (
    <div className="@container/samples">
      <ul className="m-0 flex list-none flex-col gap-1 p-0 font-mono text-xs leading-5 @max-xl/samples:gap-2.5">
        {samples.map((sample, index) => (
          <li key={index} className="flex gap-x-4 @max-xl/samples:flex-col">
            <time
              dateTime={sample.timestamp.toISOString()}
              className="shrink-0 text-muted-foreground tabular-nums"
            >
              {formatDayName(sample.timestamp)}, {formatClock(sample.timestamp)}
            </time>
            {sample.message.trim() ? (
              <span className="min-w-0 break-words text-foreground">{sample.message}</span>
            ) : (
              <span className="text-muted-foreground">no message</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
