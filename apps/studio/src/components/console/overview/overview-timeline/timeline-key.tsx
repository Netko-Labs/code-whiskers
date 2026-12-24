import { formatInteger } from '@/components/shared/stats'
import { BAR_FILL, type TimelineKeyProps } from '../lib'

const SWATCH = 'size-2 rounded-[2px]'

/** What the colors mean and how high the bars go; with one color there is nothing to explain. */
export function TimelineKey({ peak, hasFresh }: TimelineKeyProps) {
  return (
    <div className="absolute inset-x-0 top-0 flex h-4 items-center gap-3 text-[10px] text-muted-foreground">
      {hasFresh && (
        <>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className={`${SWATCH} ${BAR_FILL.fresh}`} />
            New or back, still open
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className={`${SWATCH} ${BAR_FILL.known}`} />
            Other errors
          </span>
        </>
      )}
      {peak > 0 && (
        <span className="ml-auto font-mono tabular-nums">peak {formatInteger(peak)}</span>
      )}
    </div>
  )
}
