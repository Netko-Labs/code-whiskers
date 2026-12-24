import { countOf, formatInteger, nounFor } from '@/components/shared/stats'
import type { UsageDay } from '@/integrations/whiskers'
import type { LaneEvidence, UsageKind, UsageLane } from '../types'
import { USAGE_LANES } from '../values'

function factOf(kind: UsageKind, worker: LaneEvidence | undefined): string | null {
  if (!worker) return null
  if (kind === 'reviews') {
    const { inFlight } = worker.activity
    return inFlight > 0 ? `${formatInteger(inFlight)} in progress` : null
  }
  const days = kind === 'events' ? worker.errorEventRetentionDays : worker.telemetryRetentionDays
  return `kept ${countOf(days, 'day')}`
}

/** A lane sums the days that were counted, and has no total when none was. */
export function lanesOf(days: UsageDay[], worker: LaneEvidence | undefined): UsageLane[] {
  return USAGE_LANES.map(({ kind, noun }) => {
    const counted = days.flatMap((day) => day[kind] ?? [])
    const total = counted.length > 0 ? counted.reduce((sum, count) => sum + count, 0) : null
    return {
      kind,
      label: nounFor(total, noun),
      total,
      peak: Math.max(0, ...counted),
      fact: total === null ? 'not counted yet' : factOf(kind, worker),
    }
  })
}
