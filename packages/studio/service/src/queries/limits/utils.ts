import { type Limits, LimitsUpdateSchema } from '@code-whiskers/studio-domain'
import { INHERITED_LIMITS } from './constants'

/** A row written before a limit existed leaves that one inherited. */
export function limitsFrom(value: unknown): Limits {
  const stored = LimitsUpdateSchema.safeParse(value)
  return { ...INHERITED_LIMITS, ...stored.data }
}
