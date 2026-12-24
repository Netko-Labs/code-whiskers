import { formatDay, formatMinute, formatSecond, formatWindow } from '../telemetry-time'
import type { ColumnSpan, CursorMove, CursorState, LaneScale, TimeColumns, TimeTick } from './types'
import {
  CUT_AT,
  DAY,
  LAST_TICK,
  MAX_TICKS,
  MIN_MARKS_TO_CUT,
  READING,
  READOUT_GAP_PX,
  READOUT_WIDTH_PX,
  TALLEST_UNCUT,
  TICK_STEPS_MS,
  USUAL_SHARE,
} from './values'

export function columnAt(fraction: number, count: number): number | null {
  if (count === 0) return null
  return Math.min(count - 1, Math.max(0, Math.floor(fraction * count)))
}

function targetOf(active: number | null, key: string, count: number): number | undefined {
  const from = active ?? count
  if (key === 'ArrowLeft') return Math.max(0, from - 1)
  if (key === 'ArrowRight') return Math.min(count - 1, from + 1)
  if (key === 'Home') return 0
  return key === 'End' ? count - 1 : undefined
}

/** Where a key takes the cursor; `undefined` leaves the key to the page. */
export function moveCursor(state: CursorState, move: CursorMove): CursorState | undefined {
  if (move.count === 0) return undefined
  if (move.key === 'Escape') return state.active === null ? undefined : READING
  const active = targetOf(state.active, move.key, move.count)
  if (active === undefined) return undefined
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
export function readoutPlace(
  { count }: TimeColumns,
  { start, end }: ColumnSpan,
): { left: string } | { right: string } {
  const plot = '(100% - var(--lane-label))'
  const room = `100% - ${READOUT_WIDTH_PX}px`
  if (start > count - 1 - end) {
    const after = `${plot} * ${(count - start) / count} + ${READOUT_GAP_PX}px`
    return { right: `min(${after}, ${room})` }
  }
  const before = `var(--lane-label) + ${plot} * ${(end + 1) / count} + ${READOUT_GAP_PX}px`
  return { left: `min(${before}, ${room})` }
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
  const step = TICK_STEPS_MS.find((candidate) => length / candidate <= MAX_TICKS) ?? DAY * 30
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
    const isDay = step >= DAY || (at.getHours() === 0 && at.getMinutes() === 0 && step >= 60_000)
    const label = isDay ? formatDay(at) : step < 60_000 ? formatSecond(at) : formatMinute(at)
    ticks.push({ at: at.getTime(), position, label })
  }
}
