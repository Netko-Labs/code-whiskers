import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing, TONE_DOT } from '@/components/shared/status'
import type { CrumbRowProps } from '../lib'
import { LongText } from '../shared/long-text'

/** How long before the event, then what it was. The line runs through every row into the event. */
export function CrumbRow({ crumb, isEnd = false }: CrumbRowProps) {
  const { category, message, tone, offset, clock } = crumb

  return (
    <li className="group col-span-full grid grid-cols-subgrid font-mono text-xs leading-5">
      <span
        title={clock}
        className="py-0.5 text-right text-2xs text-muted-foreground tabular-nums leading-5"
      >
        {offset}
      </span>
      <span aria-hidden className="relative flex justify-center @max-2xl:row-span-2">
        <span
          className={cn(
            'absolute top-0 w-px bg-border group-first:top-3',
            isEnd ? 'h-2.5' : 'bottom-0',
          )}
        />
        {isEnd ? (
          <StateRing
            state="broken"
            tone={tone}
            size="sm"
            className="relative mt-1.5 rounded-full bg-background"
          />
        ) : (
          <span
            className={cn(
              'relative mt-[9px] size-1.5 rounded-full ring-2 ring-background',
              TONE_DOT[tone],
            )}
          />
        )}
      </span>
      <span
        title={category}
        className="truncate pt-0.5 text-muted-foreground @max-2xl:col-start-3 @2xl:pb-0.5"
      >
        {category}
      </span>
      <span
        className={cn(
          'min-w-0 break-words pb-1.5 @max-2xl:col-start-3 @2xl:py-0.5',
          isEnd && 'line-clamp-3 font-medium text-foreground',
        )}
      >
        {isEnd ? message : <LongText lines={3}>{message}</LongText>}
      </span>
    </li>
  )
}
