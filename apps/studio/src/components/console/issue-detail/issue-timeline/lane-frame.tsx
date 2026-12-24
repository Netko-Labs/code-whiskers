import { cn } from '@code-whiskers/ui/lib/utils'
import type { LaneFrameProps } from '../lib'

/** A lane's box: its label beside the columns, or above them in a narrow pane. The skeleton's too. */
export function LaneFrame({ isTall = false, label, children }: LaneFrameProps) {
  return (
    <div className="flex flex-col border-rule-soft border-b @2xl:flex-row">
      <div className="flex shrink-0 items-baseline gap-x-2 pt-2 @2xl:w-(--lane-label) @2xl:flex-col @2xl:justify-center @2xl:pt-0 @2xl:pr-4">
        {label}
      </div>
      <div className={cn('relative min-w-0 @2xl:flex-1', isTall ? 'h-24' : 'h-9')}>{children}</div>
    </div>
  )
}
