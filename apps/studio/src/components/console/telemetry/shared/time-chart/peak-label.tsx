import { cn } from '@code-whiskers/ui/lib/utils'
import type { PeakTextProps } from './types'
import { POINT } from './values'

/** What a full-height mark stands for; where some go past it, the point they end in says so. */
export function PeakText({ value, isCut = false }: PeakTextProps) {
  return (
    <span aria-hidden className="whitespace-nowrap font-mono font-normal text-[10px] tabular-nums">
      {isCut ? (
        <>
          <span className={cn('mr-1 inline-block w-2 bg-chart-1', POINT)} />
          over {value}
        </>
      ) : (
        `peak ${value}`
      )}
    </span>
  )
}

/** The same in the corner of a lane, whose marks keep clear of it. */
export function PeakLabel(props: PeakTextProps) {
  return (
    <span className="absolute top-0 right-0 text-muted-foreground leading-[14px]">
      <PeakText {...props} />
    </span>
  )
}
