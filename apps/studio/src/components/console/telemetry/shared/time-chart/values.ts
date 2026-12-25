import type { TimeColumns } from './types'

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

/** Distances between axis labels that land on times people say. */
export const TICK_STEPS_MS = [
  SECOND,
  5 * SECOND,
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
  4 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  5 * DAY,
  10 * DAY,
]
export const MAX_TICKS = 7
/** A label that starts later than this would run past the chart's edge, on a phone earlier still. */
export const LAST_TICK = 0.95
export const LAST_TICK_ON_PHONE = 0.9
/** A chart with fewer marks than this has no usual height to cut the others at. */
export const MIN_MARKS_TO_CUT = 8
/** The height most marks stay under, how far past it the tallest may reach uncut, where it is cut. */
export const USUAL_SHARE = 0.9
export const TALLEST_UNCUT = 3
export const CUT_AT = 1.5
export const READING: { active: null; anchor: null } = { active: null, anchor: null }
/** The upward point of a mark that goes past the top of its lane. */
export const POINT = 'h-1 [clip-path:polygon(0_100%,50%_0,100%_100%)]'
export const AXIS_HINT =
  'Left and right arrows read one column at a time. Hold Shift to select several, Enter shows only that time, Escape lets go.'
export const SELECT_HINT = 'Click or drag to see only this time'
export const ENTER_HINT = 'Enter shows only this time'
/** Air between the marks and their readout, and the room it needs at the least. */
export const READOUT_GAP_PX = 12
export const READOUT_WIDTH_PX = 224
export const NO_COLUMNS: TimeColumns = { from: 0, stepMs: 0, count: 0 }
