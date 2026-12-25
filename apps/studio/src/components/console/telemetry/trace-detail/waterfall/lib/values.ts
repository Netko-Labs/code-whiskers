/**
 * Name, bar, how long. Short of room the names take more of it, and with none left the name and its
 * duration stand over the bar.
 */
export const WATERFALL_GRID =
  'grid grid-cols-[minmax(200px,38%)_minmax(0,1fr)_64px] items-center gap-x-3 pr-3 @max-3xl/list:grid-cols-[44%_minmax(0,1fr)_64px] @max-xl/list:grid-cols-[minmax(0,1fr)_auto] @max-xl/list:gap-x-2'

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

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
/** From ten seconds up the clock stops being decimal. */
export const CLOCK_STEPS_MS = [
  10 * SECOND,
  15 * SECOND,
  30 * SECOND,
  MINUTE,
  2 * MINUTE,
  5 * MINUTE,
  10 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  2 * HOUR,
  6 * HOUR,
]
