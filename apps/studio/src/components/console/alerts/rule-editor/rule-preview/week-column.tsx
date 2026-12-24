import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import type { WeekColumnProps } from './lib'

/** What happened in six hours, and above it a mark where the rule would have spoken. */
export function WeekColumn({ bucket, peak, isActive }: WeekColumnProps) {
  return (
    <span
      className={cn(
        'flex h-full min-w-0 flex-col items-center transition-colors duration-fast',
        isActive && 'bg-surface-selected',
      )}
    >
      <span className="relative flex h-5 w-full shrink-0 items-center justify-center before:absolute before:inset-x-0 before:h-px before:bg-rule-soft">
        {bucket.firings > 0 && (
          <StateRing
            state="broken"
            tone="error"
            size="sm"
            className="relative shrink-0 rounded-full bg-background max-md:size-2.5"
          />
        )}
      </span>
      <span className="flex w-full flex-1 items-end">
        {bucket.volume > 0 && (
          <span
            style={{ height: `max(3px, ${(bucket.volume / peak) * 100}%)` }}
            className="mx-px w-full rounded-t-[3px] bg-foreground/25"
          />
        )}
      </span>
    </span>
  )
}
