import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { TONE_DOT } from '@/components/shared/status'
import { KNOWN_FILL, type TimelineBarsProps } from '../lib'

/** Grey is known, color is where it began or came back. The key is only there with a colored bar. */
export function TimelineBars({ buckets, peak, trouble, tone }: TimelineBarsProps) {
  return (
    <>
      <span className="absolute inset-x-0 top-0 flex h-4 items-center gap-1.5 text-[10px] text-muted-foreground">
        {trouble && (
          <>
            <span aria-hidden className={cn('size-2 rounded-[2px]', TONE_DOT[tone])} />
            {trouble}
          </>
        )}
        {peak > 0 && (
          <span className="ml-auto font-mono tabular-nums">peak {formatInteger(peak)}</span>
        )}
      </span>
      {buckets.map(({ at, events, isTrouble }) => (
        <span key={at.getTime()} className="relative flex items-end justify-center">
          {events > 0 && (
            <span
              style={{ height: `max(3px, ${(events / peak) * 100}%)` }}
              className={cn(
                'mx-px w-full max-w-7 rounded-t-[3px] @2xl:mx-0.5',
                isTrouble ? TONE_DOT[tone] : KNOWN_FILL,
              )}
            />
          )}
        </span>
      ))}
    </>
  )
}
