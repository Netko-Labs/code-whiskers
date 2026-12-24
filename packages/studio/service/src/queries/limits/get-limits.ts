import { LimitsSchema, setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { INHERITED_LIMITS, LIMITS_KEY } from './constants'
import type { LimitsRecord } from './types'

export const getLimits = async (): Promise<LimitsRecord> => {
  const [row] = await db
    .select({ value: setting.value, updatedAt: setting.updatedAt })
    .from(setting)
    .where(eq(setting.key, LIMITS_KEY))
    .limit(1)
  const stored = LimitsSchema.partial().safeParse(row?.value)
  return stored.success
    ? { limits: { ...INHERITED_LIMITS, ...stored.data }, updatedAt: row?.updatedAt ?? null }
    : { limits: INHERITED_LIMITS, updatedAt: null }
}
