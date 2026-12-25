import { LOG_PAGE_SIZE, type WhiskersLog, type WindowSpec } from '@/integrations/whiskers'
import { formatDayName } from '../../../shared/telemetry-time'
import type { DayBand, TailInput, TailState } from './types'

/** How long a click on Pause may take to reach the page. */
const PAUSE_SLACK_MS = 5_000

export function newestId(lines: WhiskersLog[]): number {
  return lines.reduce((newest, line) => Math.max(newest, line.id), 0)
}

export function startTail(filterKey: string, window: WindowSpec): TailState {
  return {
    filterKey,
    window,
    readWindow: window,
    seenId: null,
    held: null,
    before: undefined,
    isAskedAtTop: false,
    openIds: new Set(),
  }
}

function isSameWindow(a: WindowSpec, b: WindowSpec): boolean {
  if ('sinceMs' in a || 'sinceMs' in b) {
    return 'sinceMs' in a && 'sinceMs' in b && a.sinceMs === b.sinceMs
  }
  return a.from === b.from && a.to === b.to
}

/** Pausing pins the very window that was sliding, so nothing on screen has a reason to change. */
export function isPauseOf(before: WindowSpec, after: WindowSpec, now: number): boolean {
  if (!('sinceMs' in before) || 'sinceMs' in after) return false
  return (
    Math.abs(after.to - now) < PAUSE_SLACK_MS &&
    Math.abs(after.to - after.from - before.sinceMs) < PAUSE_SLACK_MS
  )
}

/** Until it has, the lines of the last filter are on screen, and those must not be held. */
function hasOwnLines({ seenId }: TailState): boolean {
  return seenId !== null
}

/** Applied on every render: returns the same state while there is nothing to change. */
export function nextTail(tail: TailState, input: TailInput, now = Date.now()): TailState {
  const isSameFilter = tail.filterKey === input.filterKey
  if (!isSameFilter || !isSameWindow(tail.window, input.window)) {
    const canHold = isSameFilter && hasOwnLines(tail)
    if (canHold && input.lines && isPauseOf(tail.window, input.window, now)) {
      return { ...tail, window: input.window, held: tail.held ?? input.lines }
    }
    return nextTail(startTail(input.filterKey, input.window), input, now)
  }
  if (!input.lines || !input.isSettled) return tail

  const seen = tail.seenId === null ? { ...tail, seenId: newestId(input.lines) } : tail
  if (!('sinceMs' in input.window)) return seen
  const kept = seen.isAskedAtTop && input.isAway ? { ...seen, isAskedAtTop: false } : seen
  // Without lines there is no chart either, and the top of the list lies where a scrolled one would.
  const hasLines = (kept.held ?? input.lines).length > 0
  const isReading = hasLines && (input.isAway || kept.isAskedAtTop || kept.openIds.size > 0)
  if (isReading === (kept.held !== null)) return kept
  return { ...kept, held: isReading ? input.lines : null, before: undefined }
}

export function withToggled(tail: TailState, id: number): TailState {
  const openIds = new Set(tail.openIds)
  if (!openIds.delete(id)) openIds.add(id)
  return { ...tail, openIds }
}

/** Going back in time starts from what is on screen, which therefore has to stay. */
export function withOlder(tail: TailState, lines: WhiskersLog[]): TailState {
  if (!hasOwnLines(tail)) return tail
  const held = tail.held ?? lines
  return { ...tail, held, before: held.at(-1)?.id, isAskedAtTop: true }
}

/** Lets go of all that was held; what arrived meanwhile still counts as new. */
export function withNewest(tail: TailState): TailState {
  return { ...tail, held: null, before: undefined, isAskedAtTop: false, openIds: new Set() }
}

export function waitingLines(tail: TailState, newest: WhiskersLog[] | undefined): number {
  if (!tail.held || !newest) return 0
  const lastHeld = newestId(tail.held)
  return newest.filter((line) => line.id > lastHeld).length
}

export function isFullPage(lines: WhiskersLog[]): boolean {
  return lines.length >= LOG_PAGE_SIZE
}

/** Lines per day, the days named as soon as one of them is not today. */
export function dayBands(lines: WhiskersLog[], now = new Date()): DayBand[] {
  const bands: DayBand[] = []
  for (const line of lines) {
    const key = line.timestamp.toDateString()
    const band = bands.at(-1)
    if (band?.key === key) band.lines.push(line)
    else bands.push({ key, label: formatDayName(line.timestamp, now), lines: [line] })
  }
  const isAllToday = bands.every((band) => band.key === now.toDateString())
  return isAllToday ? bands.map((band) => ({ ...band, label: undefined })) : bands
}
