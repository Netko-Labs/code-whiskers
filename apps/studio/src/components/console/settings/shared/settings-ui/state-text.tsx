import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import type { StateTextProps } from './lib'

/** A state as a ring and the words that say it. */
export function StateText({ state, tone = 'neutral', children, className }: StateTextProps) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <StateRing state={state} tone={tone} size="sm" />
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}
