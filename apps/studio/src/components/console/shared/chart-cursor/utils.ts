import type { CSSProperties, PointerEvent } from 'react'
import type { ChartCursor } from './types'

/** Past either edge a pointer stays on the last column it passed. */
export function columnAt(fraction: number, count: number): number | null {
  if (count === 0) return null
  return Math.min(count - 1, Math.max(0, Math.floor(fraction * count)))
}

/** For a handler on the element whose width the columns share. */
export function columnUnder(event: PointerEvent<HTMLElement>, count: number): number | null {
  const box = event.currentTarget.getBoundingClientRect()
  return columnAt((event.clientX - box.left) / box.width, count)
}

/** Spread over the element whose width the columns share: it lays them out and reads the pressed one. */
export function columnTrack(count: number, move: ChartCursor['move']) {
  const track = (event: PointerEvent<HTMLElement>) => move(columnUnder(event, count))
  return {
    onPointerMove: track,
    onPointerDown: track,
    style: { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` },
  }
}

/** Where a readout stands: next to its column, 0 to 1 across the chart, and never past the edge. */
export function besideColumn(position: number, gapPx = 16): CSSProperties {
  return {
    left: `calc(var(--lane-label) + (100% - var(--lane-label)) * ${position})`,
    transform: `translateX(${position > 0.5 ? `calc(-100% - ${gapPx}px)` : `${gapPx}px`})`,
  }
}

/**
 * Where a key takes the reading: from nowhere it starts at the newest column, and `null` lets go.
 * `undefined` leaves the key to the page, Escape too while no column is read.
 */
export function columnAfter(
  active: number | null,
  key: string,
  count: number,
): number | null | undefined {
  if (count === 0) return undefined
  if (key === 'Escape') return active === null ? undefined : null
  const from = active ?? count
  if (key === 'ArrowLeft') return Math.max(0, from - 1)
  if (key === 'ArrowRight') return Math.min(count - 1, from + 1)
  if (key === 'Home') return 0
  return key === 'End' ? count - 1 : undefined
}
