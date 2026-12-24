import { useState } from 'react'
import type { SteadyOrder } from '../types'
import { orderAfter } from '../utils'

/**
 * A row stays where it is while someone works on it. Sorting at once would slide the next row
 * under the same pointer, and a second press would mute another rule.
 */
export function useSteadyOrder<Row extends { id: string }>(
  rows: Row[],
  compare: (a: Row, b: Row) => number,
  newsOf: (row: Row) => string | number,
): Row[] {
  const [held, setHeld] = useState<SteadyOrder>({ news: '', ids: [] })
  const order = orderAfter(held, rows, compare, newsOf)
  if (order !== held) setHeld(order)

  const byId = new Map(rows.map((row) => [row.id, row]))
  return order.ids.flatMap((id) => byId.get(id) ?? [])
}
