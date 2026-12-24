/** Rows stored on one UTC day; null when that day was never counted, which is not zero. */
export interface UsageEntry {
  day: string
  events: number | null
  logs: number | null
  spans: number | null
  reviews: number | null
}
