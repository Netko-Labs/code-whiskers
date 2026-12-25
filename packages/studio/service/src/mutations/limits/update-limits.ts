import { type LimitsPatch, setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { sql } from 'drizzle-orm'
import { getLimits, LIMITS_KEY, type LimitsRecord } from '../../queries/limits'

export const updateLimits = async (userId: string, limits: LimitsPatch): Promise<LimitsRecord> => {
  const updatedAt = new Date()
  // The driver stores a parameter as a JSON string holding the object, which `||` cannot merge.
  const merged = sql`(${setting.value} #>> '{}')::jsonb || ${JSON.stringify(limits)}::text::jsonb`
  await db
    .insert(setting)
    .values({ key: LIMITS_KEY, value: limits, updatedBy: userId, updatedAt })
    .onConflictDoUpdate({
      target: setting.key,
      set: { value: merged, updatedBy: userId, updatedAt },
    })
  return getLimits()
}
