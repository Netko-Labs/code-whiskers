import { type Limits, LimitsSchema } from '@code-whiskers/studio-domain'
import type { LimitOrigins, LimitsDraft, ParsedLimits } from './types'
import { LIMIT_SPECS } from './values'

export function limitsDraftFrom(limits?: Limits): LimitsDraft {
  const textOf = (value: number | null | undefined) => value?.toString() ?? ''
  return {
    maxConcurrentReviews: textOf(limits?.maxConcurrentReviews),
    errorRetentionDays: textOf(limits?.errorRetentionDays),
    telemetryRetentionDays: textOf(limits?.telemetryRetentionDays),
  }
}

const numberOrNull = (value: string): number | null => (value.trim() ? Number(value) : null)

export function parseLimits(draft: LimitsDraft): ParsedLimits {
  const values = {
    maxConcurrentReviews: numberOrNull(draft.maxConcurrentReviews),
    errorRetentionDays: numberOrNull(draft.errorRetentionDays),
    telemetryRetentionDays: numberOrNull(draft.telemetryRetentionDays),
  }
  const parsed = LimitsSchema.safeParse(values)
  if (parsed.success) return { limits: parsed.data, errors: {} }
  const wrong = new Set(parsed.error.issues.map(({ path }) => path[0]))
  const errors = LIMIT_SPECS.filter(({ name }) => wrong.has(name)).map(({ name, max }) => [
    name,
    `A whole number from 1 to ${max.toLocaleString()}`,
  ])
  return { limits: null, errors: Object.fromEntries(errors) }
}

const daysOf = (days: number) => `${days.toLocaleString()} ${days === 1 ? 'day' : 'days'}`

/**
 * What a shorter retention takes away, said before it is saved: the rows do not come back. Only the
 * worker knows what applies while a field is empty, so with it silent an edit may delete.
 */
export function lossOf(
  limits: Limits | null,
  saved: Limits | undefined,
  origins: LimitOrigins,
): string | null {
  if (!limits) return null
  const lost = LIMIT_SPECS.flatMap(({ name, holds }) => {
    if (!holds || limits[name] === saved?.[name]) return []
    const inForce = origins[name]?.value ?? saved?.[name]
    const next = limits[name] ?? origins[name]?.fallback
    const isCertain = !!inForce && !!next
    if (isCertain && next >= inForce) return []
    return [{ rows: `${holds} older than ${next ? daysOf(next) : 'the default'}`, isCertain }]
  })
  if (lost.length === 0) return null
  const rows = lost.map((loss) => loss.rows).join(' and ')
  return lost.every((loss) => loss.isCertain)
    ? `Saving deletes ${rows} within the hour. They do not come back.`
    : `Saving may delete ${rows}: Whiskers did not say how long it keeps them now. They do not come back.`
}
