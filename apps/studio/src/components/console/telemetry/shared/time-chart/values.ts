import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from '@/shared/format-date'
import type { TimeColumns } from './types'

/** Distances between axis labels that land on times people say. */
export const TICK_STEPS_MS = [
  SECOND_MS,
  5 * SECOND_MS,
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
  4 * HOUR_MS,
  6 * HOUR_MS,
  12 * HOUR_MS,
  DAY_MS,
  2 * DAY_MS,
  5 * DAY_MS,
  10 * DAY_MS,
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
