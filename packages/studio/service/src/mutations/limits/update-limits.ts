import { type Limits, setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { LIMITS_KEY, type LimitsRecord } from '../../queries/limits'

export const updateLimits = async (userId: string, limits: Limits): Promise<LimitsRecord> => {
  const updatedAt = new Date()
  await db
    .insert(setting)
    .values({ key: LIMITS_KEY, value: limits, updatedBy: userId, updatedAt })
    .onConflictDoUpdate({
      target: setting.key,
      set: { value: limits, updatedBy: userId, updatedAt },
    })
  return { limits, updatedAt }
}
