import type { LaneLabelProps } from './types'

/** A total on the lane it was counted from, with whatever else that lane has to say. */
export function LaneLabel({ value, name, children }: LaneLabelProps) {
  return (
    <div className="flex min-w-0 gap-x-3 max-md:flex-wrap max-md:items-baseline md:flex-col">
      <span className="flex h-7 min-w-0 items-baseline gap-2">
        {value !== undefined && (
          <span className="font-medium font-mono text-foreground text-title tabular-nums max-md:text-ui">
            {value}
          </span>
        )}
        <span className="truncate text-muted-foreground text-ui">{name}</span>
      </span>
      {children}
    </div>
  )
}
