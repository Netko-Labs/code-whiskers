import { cn } from '@code-whiskers/ui/lib/utils'
import type { LaneFrameProps } from '../lib'

/** A lane's box: beside its label from `md`, under it on a phone. The skeleton uses the same one. */
export function LaneFrame({ isTall, label, children }: LaneFrameProps) {
  return (
    <div className="flex flex-col border-rule-soft border-b md:flex-row">
      <div className="flex h-7 pointer-coarse:max-md:h-10 shrink-0 items-end md:h-auto md:w-(--lane-label) md:items-center md:pr-4">
        {label}
      </div>
      <div className={cn('relative min-w-0 md:flex-1', isTall ? 'h-28' : 'h-8 md:h-11')}>
        {children}
      </div>
    </div>
  )
}
