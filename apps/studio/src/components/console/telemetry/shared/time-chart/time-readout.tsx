import type { ReadoutRowProps, TimeReadoutProps } from './types'
import { readoutPlace, windowLabel } from './utils'
import { ENTER_HINT, SELECT_HINT } from './values'

/** What the columns under the cursor hold; beside them on the roomier side, never past the edge. */
export function TimeReadout({ columns, span, isSelectable, children }: TimeReadoutProps) {
  return (
    <div
      aria-hidden
      style={readoutPlace(columns, span)}
      className="pointer-events-none absolute top-2 z-20 flex w-max max-w-[min(280px,60%)] flex-col gap-1 rounded-lg bg-popover px-3 py-2.5 text-2xs text-popover-foreground shadow-overlay max-md:max-w-[56%]"
    >
      <span className="font-mono text-muted-foreground tabular-nums">
        {windowLabel(columns, span)}
      </span>
      {children}
      {isSelectable && (
        <span className="hidden pt-1 text-muted-foreground pointer-fine:block">
          <span className="group-has-[[role=slider]:focus-visible]/chart:hidden">
            {SELECT_HINT}
          </span>
          <span className="hidden group-has-[[role=slider]:focus-visible]/chart:inline">
            {ENTER_HINT}
          </span>
        </span>
      )}
    </div>
  )
}

export function ReadoutRow({ swatch, label, value }: ReadoutRowProps) {
  return (
    <span className="flex items-center gap-2">
      {swatch && <span className={`size-2 shrink-0 rounded-[2px] ${swatch}`} />}
      <span className="flex-1">{label}</span>
      <span className="pl-4 font-mono tabular-nums">{value}</span>
    </span>
  )
}
