import { cn } from '@code-whiskers/ui/lib/utils'
import type { TimeBarsProps } from './types'

/**
 * Stacked columns; a value above zero is never drawn away to nothing, one error in a thousand shows.
 * The tallest column gives that room up from its larger parts, not past the peak.
 */
export function TimeBars({ bars, peak }: TimeBarsProps) {
  return (
    <span
      aria-hidden
      style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
      className="absolute inset-0 grid"
    >
      {bars.map((segments, index) => (
        <span key={index} className="flex h-full flex-col-reverse px-px">
          {segments
            .filter((segment) => segment.value > 0)
            .map((segment) => (
              <span
                key={segment.key}
                style={{ height: `${(segment.value / Math.max(peak, 1)) * 100}%` }}
                className={cn('min-h-0.5 last:rounded-t-[2px]', segment.className)}
              />
            ))}
        </span>
      ))}
    </span>
  )
}
