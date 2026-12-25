import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { endLinesOnDots } from '@/shared/facts'
import type { StateTextProps } from './lib'

/** A state as a ring and the words that say it, all of them: nothing else on the page does. */
export function StateText({ state, tone = 'neutral', children, className }: StateTextProps) {
  return (
    <span className={cn('inline-flex min-w-0 gap-1.5', className)}>
      <span className="flex h-lh shrink-0 items-center">
        <StateRing state={state} tone={tone} size="sm" />
      </span>
      <span className="min-w-0 text-pretty">
        {typeof children === 'string' ? endLinesOnDots(children) : children}
      </span>
    </span>
  )
}
