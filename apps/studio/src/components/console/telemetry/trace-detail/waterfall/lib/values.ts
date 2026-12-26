import { HOUR_MS, MINUTE_MS, SECOND_MS } from '@/shared/format-date'

/**
 * Name, bar, how long. Short of room the names take more of it, and with none left the name and its
 * duration stand over the bar.
 */
export const WATERFALL_GRID =
  'grid grid-cols-[minmax(200px,38%)_minmax(0,1fr)_64px] items-center gap-x-3 pr-3 @max-3xl/list:grid-cols-[44%_minmax(0,1fr)_64px] @max-xl/list:grid-cols-[minmax(0,1fr)_auto] @max-xl/list:gap-x-2'

/** Not drawn while it is out of sight, a line holds the height it has in either layout. */
export const UNDRAWN_SPAN =
  '[contain-intrinsic-size:auto_var(--row-compact)] [content-visibility:auto] @max-xl/list:[contain-intrinsic-size:auto_44px]'

/** Quiet beside the name, but still legible on the surface of the selected line. */
export const QUIET_TEXT = 'text-muted-foreground group-aria-selected/row:text-foreground'

/** This many of the same call in a row say nothing one by one. */
export const MIN_REPEATS = 5
export const INDENT_PX = 14
/** Deeper than this and the names would run out of room; the level is still said aloud. */
export const MAX_INDENTS = 10

/** About a pixel of the axis, as a share of it. */
export const THINNEST_MARK = 1 / 500
/** The sticky axis covers this much of the pane. */
export const AXIS_HEIGHT = 32

export const MAX_TICKS = 6
/** A label that starts later than this would run into the edge; its line is still drawn. */
export const LAST_LABEL_PERCENT = 92
/** Past this share of the axis a reading stands before its line instead of after it. */
export const READING_TURNS_AT = 0.5
/** What a character of the axis takes in its 10px mono, and what stands clear beside a label. */
export const AXIS_CHARACTER = 6
export const AXIS_LABEL_INSET = 4

/** From ten seconds up the clock stops being decimal. */
export const CLOCK_STEPS_MS = [
  10 * SECOND_MS,
  15 * SECOND_MS,
  30 * SECOND_MS,
  MINUTE_MS,
  2 * MINUTE_MS,
  5 * MINUTE_MS,
  10 * MINUTE_MS,
  15 * MINUTE_MS,
  30 * MINUTE_MS,
  HOUR_MS,
  2 * HOUR_MS,
  6 * HOUR_MS,
]
