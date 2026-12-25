import type { NumberFormat, SparkBar, SparklineGeometry } from './types'

const STROKE_INSET = 1.5
/** Past it a column has no room for a count and nobody reads its units. */
const EXACT_COUNT_LIMIT = 100_000

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** Scales into the box with a stroke-wide inset so the line never clips at the edges. */
export function sparklineGeometry(
  values: number[],
  width: number,
  height: number,
): SparklineGeometry {
  if (values.length === 0) return { line: '', area: '' }
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const step = values.length > 1 ? (width - STROKE_INSET * 2) / (values.length - 1) : 0
  const usable = height - STROKE_INSET * 2
  const points = values.map((value, index) => {
    const x = round(STROKE_INSET + index * step)
    const y = round(
      max === min ? height / 2 : STROKE_INSET + usable - ((value - min) / span) * usable,
    )
    return `${x},${y}`
  })
  const line = `M${points.join(' L')}`
  const lastX = round(STROKE_INSET + (values.length - 1) * step)
  return { line, area: `${line} L${lastX},${height} L${STROKE_INSET},${height} Z` }
}

/**
 * Zero still gets a 1px stub so an empty hour reads as "nothing", not "missing", and anything more
 * stands above it. Pass the same `max` to several drawings to compare them.
 */
export function sparkBars(
  values: number[],
  width: number,
  height: number,
  gap = 1,
  max = Math.max(...values),
): SparkBar[] {
  if (values.length === 0) return []
  const barWidth = Math.max(1, (width - gap * (values.length - 1)) / values.length)
  return values.map((value, index) => {
    const barHeight = Math.max(value > 0 ? 2 : 1, round((value / (max || 1)) * height))
    return {
      x: round(index * (barWidth + gap)),
      y: round(height - barHeight),
      width: round(barWidth),
      height: barHeight,
    }
  })
}

export const formatInteger: NumberFormat = (value) => Math.round(value).toLocaleString('en')

/** `12,400` and `128.4K`: a count in a column, the same in every list. */
export const formatCount: NumberFormat = (value) =>
  value < EXACT_COUNT_LIMIT
    ? formatInteger(value)
    : value.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 })

export function nounFor(count: number | null | undefined, noun: string, many = `${noun}s`): string {
  return count === 1 ? noun : many
}

/** "1 event", "1,204 events". */
export function countOf(count: number, noun: string, many?: string): string {
  return `${formatInteger(count)} ${nounFor(count, noun, many)}`
}
