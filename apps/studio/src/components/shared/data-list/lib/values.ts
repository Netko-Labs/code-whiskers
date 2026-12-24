import type { RovingMove, RowDensity } from './types'

export const ROW_SELECTOR = '[data-slot="data-row"]'

export const FOCUSABLE_ROW = 'a[href], button, [tabindex]'

export const ROVING_KEYS: Record<string, RovingMove> = {
  ArrowDown: 1,
  j: 1,
  ArrowUp: -1,
  k: -1,
  Home: 'first',
  End: 'last',
}

/** Its scroll margin is the filter bar's height: the bar sticks, and would cover a row the keys reach. */
export const DATA_ROW =
  'group/row focus-ring-inset relative flex w-full min-w-0 scroll-mt-12 items-center gap-3 px-gutter text-left text-foreground text-ui transition-colors duration-fast hover:bg-surface-hover data-[selected=true]:bg-surface-selected'

export const ROW_RULE =
  'before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full'

/**
 * The one link or button that fills a row holding other controls: it cannot contain them, so they sit
 * beside it as `ROW_CONTROL`. Focused, it looks like a row that is a link itself.
 */
export const ROW_LINK =
  'outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring'

/** Above the link that fills the row, below the filter bar the list scrolls under. */
export const ROW_CONTROL = 'relative z-[1]'

/** Rows pad by the gutter token, so narrowing it here keeps every part of the list in line. */
export const INSET_LIST = '-mx-2 [--gutter:8px] [&_[data-slot=data-row]]:rounded-md'

/** Below 672px of the list's own width a row is two lines: what it is, then the quieter one. */
export const ROW_TEXT =
  'flex min-w-0 flex-1 items-baseline gap-3 @max-2xl/list:flex-col @max-2xl/list:items-stretch @max-2xl/list:gap-0'

export const ROW_DENSITY: Record<RowDensity, string> = {
  default: 'h-row @max-2xl/list:h-auto @max-2xl/list:min-h-row @max-2xl/list:py-2',
  compact: 'h-row-compact @max-2xl/list:h-auto @max-2xl/list:min-h-row @max-2xl/list:py-2',
  auto: 'min-h-row py-2',
}

export const SKELETON_TITLE_WIDTHS = ['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3', 'w-[45%]'] as const
