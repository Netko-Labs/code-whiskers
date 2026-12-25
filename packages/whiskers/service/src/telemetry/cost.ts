import type { IngestBody } from '../tracker'
import { REFUSED_BATCH_ROWS, ROW_BYTES, ROW_VALUES } from './constants'

/** What a batch takes of its project's budget: its rows, or what it was to read if that is more. */
export function costOf(body: IngestBody, rows: number): number {
  if (!body.ok) return REFUSED_BATCH_ROWS
  const { bytes, values } = body
  return Math.max(rows, Math.floor(bytes.length / ROW_BYTES), Math.floor(values / ROW_VALUES))
}
