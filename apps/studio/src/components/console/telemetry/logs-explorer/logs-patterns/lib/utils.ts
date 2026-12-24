import { countOf, formatInteger } from '@/components/shared/stats'
import type { WhiskersLogPattern } from '@/integrations/whiskers'
import { LEVEL_BANDS, levelBandOf } from '../../../shared/telemetry-levels'
import { MAX_PATTERNS, SCANNED_LINES } from './values'

/** The worst level among the samples: one error in a shape is what the reader came for. */
export function loudestLevel(samples: WhiskersLogPattern['samples']): string {
  const levels = samples.map((sample) => sample.level)
  for (const { key } of LEVEL_BANDS) {
    const level = levels.find((candidate) => levelBandOf(candidate) === key)
    if (level) return level
  }
  return 'info'
}

/** What the list covers, and what it leaves out. */
export function patternsNote(count: number, lines: number | undefined): string {
  const isSampled = lines !== undefined && lines > SCANNED_LINES
  const scope = isSampled
    ? `in the newest ${formatInteger(SCANNED_LINES)} of ${countOf(lines, 'line')}`
    : lines
      ? `in ${countOf(lines, 'line')}`
      : ''
  const what =
    count >= MAX_PATTERNS ? `The ${count} most common patterns` : countOf(count, 'pattern')
  return `${what} ${scope}`.trim()
}
