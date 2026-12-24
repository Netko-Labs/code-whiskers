import { countOf, formatInteger } from '@/components/shared/stats'
import { LOG_PAGE_SIZE, type WhiskersLog } from '@/integrations/whiskers'
import { formatDuration } from '../../../shared/telemetry-time'

/** Since the trace began; a line stamped by a clock that runs behind comes out before it. */
export function offsetLabel(ms: number): string {
  return ms < 0 ? `-${formatDuration(-ms)}` : `+${formatDuration(ms)}`
}

/** A full page is only known to be all there is when a total says so. */
function isCutShort(shown: number, total: number | undefined): boolean {
  return shown >= LOG_PAGE_SIZE && (total === undefined || total > shown)
}

/** Only when the list is cut short: a trace can log more than one page holds. */
export function linesNote(shown: number, total: number | undefined): string | undefined {
  if (!isCutShort(shown, total)) return undefined
  return total === undefined
    ? `The last ${countOf(shown, 'line')}`
    : `The last ${formatInteger(shown)} of ${countOf(total, 'line')}`
}

export function linesCount(shown: number, total: number | undefined): string {
  if (total === undefined && isCutShort(shown, total)) return `${formatInteger(shown)}+`
  return formatInteger(Math.max(shown, total ?? 0))
}

/** Undefined when the trace's list was cut short: what is missing from it may be the span's. */
export function spanLinesOf(
  lines: WhiskersLog[],
  spanId: string,
  total: number | undefined,
): WhiskersLog[] | undefined {
  if (isCutShort(lines.length, total)) return undefined
  return lines.filter((line) => line.spanId === spanId)
}
