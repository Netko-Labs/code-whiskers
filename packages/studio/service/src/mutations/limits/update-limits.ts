import type { LimitsUpdate } from '@code-whiskers/studio-domain'
import { LIMITS_KEY, type LimitsRecord, limitsFrom } from '../../queries/limits'
import { changeSetting } from '../../shared'

export const updateLimits = async (userId: string, update: LimitsUpdate): Promise<LimitsRecord> => {
  const { value: limits, updatedAt } = await changeSetting(userId, LIMITS_KEY, (stored) => ({
    ...limitsFrom(stored),
    ...update,
  }))
  return { limits, updatedAt }
}
