import type { SteadyOrder } from './types'

/** Sorted again only for news or another set of rows; whatever else changes keeps its place. */
export function orderAfter<Row extends { id: string }>(
  held: SteadyOrder,
  rows: Row[],
  compare: (a: Row, b: Row) => number,
  newsOf: (row: Row) => string | number,
): SteadyOrder {
  const news = rows
    .map((row) => `${row.id} ${newsOf(row)}`)
    .sort()
    .join()
  return news === held.news ? held : { news, ids: [...rows].sort(compare).map(({ id }) => id) }
}
