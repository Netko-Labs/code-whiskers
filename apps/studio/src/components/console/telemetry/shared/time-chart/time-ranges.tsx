import { cn } from '@code-whiskers/ui/lib/utils'
import type { TimeRangesProps } from './types'
import { POINT } from './values'

const MIN_HEIGHT = '2px'
/** Room for the point and a stump under it, for a bar that lies past the top altogether. */
const MIN_CUT_HEIGHT = '7px'

/** A floating bar per column, its upper end drawn firm: from the typical to the slow. */
export function TimeRanges({ ranges, peak }: TimeRangesProps) {
  const share = (value: number) => `${(value / Math.max(peak, 1e-9)) * 100}%`

  return (
    <span
      aria-hidden
      style={{ gridTemplateColumns: `repeat(${ranges.length}, minmax(0, 1fr))` }}
      className="absolute inset-0 grid"
    >
      {ranges.map((range, index) => (
        <span key={index} className="relative px-px">
          {range && range.to <= peak && (
            <span
              style={{
                bottom: `min(${share(range.from)}, 100% - ${MIN_HEIGHT})`,
                height: `max(${MIN_HEIGHT}, ${share(range.to - range.from)})`,
              }}
              className="absolute inset-x-px rounded-t-[2px] border-chart-1 border-t-2 bg-chart-1/30"
            />
          )}
          {range && range.to > peak && (
            <span
              style={{ height: `max(${MIN_CUT_HEIGHT}, ${share(peak - range.from)})` }}
              className="absolute inset-x-px top-0 flex flex-col gap-px"
            >
              <span className={cn('shrink-0 bg-chart-1', POINT)} />
              <span className="flex-1 bg-chart-1/30" />
            </span>
          )}
        </span>
      ))}
    </span>
  )
}
