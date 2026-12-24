import { nounFor } from '@/components/shared/stats'
import type { WhiskersLatestTelemetry } from '@/integrations/whiskers'
import { formatAgo } from '@/shared/format-date'
import {
  formatDay,
  isPinned,
  presetOf,
  presetReaching,
  presetsWithin,
  type RangeKey,
  type RangePreset,
  type RangeSearch,
  rangeLabel,
} from '../../telemetry-time'
import type { QuietInput, QuietReason, QuietSignal } from './types'
import { QUIET_COPY } from './values'

/** A service is anything that sent either, so the later of the two counts. */
export function lastHeardOf(signal: QuietSignal, latest: WhiskersLatestTelemetry): Date | null {
  if (signal === 'logs') return latest.lastLogAt
  if (signal === 'traces') return latest.lastSpanAt
  const [log, span] = [latest.lastLogAt, latest.lastSpanAt]
  if (!log || !span) return log ?? span
  return log > span ? log : span
}

export function quietReasonOf(
  { isFiltered, lastAt, retentionDays }: QuietInput,
  now = Date.now(),
): QuietReason {
  if (lastAt === null) return { kind: 'never' }
  if (isFiltered) return { kind: 'filtered' }
  if (lastAt === undefined) return { kind: 'unknown' }
  const preset = presetReaching(lastAt, retentionDays, now)
  return preset ? { kind: 'earlier', lastAt, preset } : { kind: 'expired', lastAt }
}

/** The longest range there is, when that is longer than the one on screen. */
export function widerPreset(
  search: RangeSearch,
  fallback: RangeKey,
  retentionDays: number,
): RangePreset | undefined {
  const widest = presetsWithin(retentionDays).at(-1)
  const isWider = isPinned(search) || (widest?.ms ?? 0) > presetOf(search.range ?? fallback).ms
  return isWider ? widest : undefined
}

/** Where nothing was found, as the range picker names it. */
export function quietSpan(search: RangeSearch, fallback: RangeKey): string {
  return isPinned(search)
    ? 'in this window'
    : `in the ${rangeLabel(search, fallback).toLowerCase()}`
}

export function quietTitle(signal: QuietSignal, search: RangeSearch, fallback: RangeKey): string {
  return `No ${nounFor(0, QUIET_COPY[signal].noun)} ${quietSpan(search, fallback)}`
}

export function quietDescription(
  signal: QuietSignal,
  reason: QuietReason,
  retentionDays: number,
): string | undefined {
  const { newest } = QUIET_COPY[signal]
  if (reason.kind === 'earlier') return `The newest ${newest} came in ${formatAgo(reason.lastAt)}.`
  if (reason.kind !== 'expired') return undefined
  const kept = retentionDays === 1 ? 'a day' : `${retentionDays} days`
  return `The last ${newest} came in on ${formatDay(reason.lastAt, 'UTC')} and is only kept for ${kept}. The exporter has been quiet since.`
}
