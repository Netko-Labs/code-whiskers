import {
  DAY_MS,
  formatDay,
  formatMessageTime,
  formatTimeOfDay,
  MINUTE_MS,
} from '@/shared/format-date'
import { columnAfter } from '../../../shared/chart-cursor'
import { formatWindow } from '../telemetry-time'
import type {
  ColumnSpan,
  CursorMove,
  CursorState,
  LaneScale,
  NoneRead,
  ReadoutPlace,
  TimeColumns,
  TimeTick,
} from './types'
import {
  CUT_AT,
  LAST_TICK,
  LAST_TICK_ON_PHONE,
  MAX_TICKS,
  MIN_MARKS_TO_CUT,
  READING,
  READOUT_GAP_PX,
  READOUT_WIDTH_PX,
  TALLEST_UNCUT,
  TICK_STEPS_MS,
  USUAL_SHARE,
} from './values'

/** Where a key takes the cursor; `undefined` leaves the key to the page. */
export function moveCursor(state: CursorState, move: CursorMove): CursorState | undefined {
  const active = columnAfter(state.active, move.key, move.count)
  if (active === undefined) return undefined
  if (active === null) return READING
  return { active, anchor: move.isExtending ? (state.anchor ?? state.active ?? active) : null }
}

export function spanOf({ active, anchor }: CursorState): ColumnSpan | null {
  if (active === null || anchor === null) return null
  return { start: Math.min(active, anchor), end: Math.max(active, anchor) }
}

/** The exact time a span covers; the column still filling ends now, not at its own end. */
export function windowOf(columns: TimeColumns, span: ColumnSpan, now = Date.now()) {
  const from = columns.from + span.start * columns.stepMs
  const to = columns.from + (span.end + 1) * columns.stepMs
  return { from, to: from < now ? Math.min(to, now) : to }
}

export function windowLabel(columns: TimeColumns, span: ColumnSpan): string {
  const { from, to } = windowOf(columns, span, Number.POSITIVE_INFINITY)
  return formatWindow(new Date(from), new Date(to))
}

/** Off to the side of the columns that has more room, so that it never covers what it explains. */
export function readoutPlace({ count }: TimeColumns, { start, end }: ColumnSpan): ReadoutPlace {
  const plot = '(100% - var(--lane-label))'
  const room = `100% - ${READOUT_WIDTH_PX}px`
  if (start > count - 1 - end) {
    const after = `${plot} * ${(count - start) / count} + ${READOUT_GAP_PX}px`
    return { right: `min(${after}, ${room})` }
  }
  const before = `var(--lane-label) + ${plot} * ${(end + 1) / count} + ${READOUT_GAP_PX}px`
  return { left: `min(${before}, ${room})` }
}

/**
 * Nothing was counted, but in answer to the question before this one, or for a scope whose projects
 * are still being read. A chart that believed it would give up its place, and move the list.
 */
export function isUncounted({ isNone, isPlaceholderData, reach }: NoneRead): boolean {
  return isNone && (isPlaceholderData || reach === 'resolving')
}

/** The tallest value, unless a few dwarf the rest: those are cut, so the others keep their shape. */
export function laneScale(values: number[]): LaneScale {
  const sorted = values.filter((value) => value > 0).sort((a, b) => a - b)
  const tallest = sorted.at(-1) ?? 0
  const usual = sorted[Math.floor((sorted.length - 1) * USUAL_SHARE)] ?? 0
  const isCut = sorted.length >= MIN_MARKS_TO_CUT && tallest > usual * TALLEST_UNCUT
  return { top: isCut ? usual * CUT_AT : tallest, isCut }
}

/** Labels on round times of the reader's own clock, the day named where a new one starts. */
export function timeTicks({ from, stepMs, count }: TimeColumns): TimeTick[] {
  const length = stepMs * count
  if (length <= 0) return []
  const step = TICK_STEPS_MS.find((candidate) => length / candidate <= MAX_TICKS) ?? DAY_MS * 30
  const start = new Date(from)
  // Counted from local midnight on the wall clock, so a daylight-saving change moves no label.
  const wall = (index: number) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, index * step)
  const midnight = wall(0).getTime()
  const ticks: TimeTick[] = []
  for (let index = Math.ceil((from - midnight) / step); ; index += 1) {
    const at = wall(index)
    const position = (at.getTime() - from) / length
    if (position > LAST_TICK) return ticks
    if (position < 0) continue
    const isDay =
      step >= DAY_MS || (at.getHours() === 0 && at.getMinutes() === 0 && step >= MINUTE_MS)
    const label = isDay
      ? formatDay(at)
      : step < MINUTE_MS
        ? formatTimeOfDay(at)
        : formatMessageTime(at)
    ticks.push({ at: at.getTime(), position, label, isWideOnly: position > LAST_TICK_ON_PHONE })
  }
}
