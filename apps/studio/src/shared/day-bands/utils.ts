import type { DayBand } from './types'
import { DAY_BANDS } from './values'

const midnight = (now: Date, daysAgo: number) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo)

/** By the reader's days, newest first; inside a band the rows keep the order of the list. */
export function groupByDay<Row>(
  rows: Row[],
  timeOf: (row: Row) => Date | null | undefined,
  now = new Date(),
): DayBand<Row>[] {
  const days = DAY_BANDS.map(({ label, daysAgo }) => ({
    label,
    since: midnight(now, daysAgo),
    rows: [] as Row[],
  }))
  const earlier: DayBand<Row> = { label: 'Earlier', rows: [] }
  for (const row of rows) {
    const at = timeOf(row)
    const band = days.find(({ since }) => at && at >= since) ?? earlier
    band.rows.push(row)
  }
  return [...days, earlier].filter((band) => band.rows.length > 0)
}
