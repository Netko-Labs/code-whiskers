import { firstShown } from '../../../shared/show-more'
import type { EventLogLine, LogStretch } from '../types'

/** The stretch of lines nearest the error, and how many were written before and after it. */
export function logsAround(logs: EventLogLine[], error: Date, limit: number): LogStretch {
  const distanceOf = (line: EventLogLine) => Math.abs(line.timestamp.getTime() - error.getTime())
  const kept = new Set(
    [...logs]
      .sort((a, b) => distanceOf(a) - distanceOf(b))
      .slice(0, firstShown(logs.length, limit)),
  )
  const earlier = Math.max(
    0,
    logs.findIndex((line) => kept.has(line)),
  )
  return { earlier, later: logs.length - earlier - kept.size }
}
