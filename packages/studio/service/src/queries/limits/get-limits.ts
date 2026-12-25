import { setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { LIMITS_KEY } from './constants'
import type { LimitsRecord } from './types'
import { limitsFrom } from './utils'

export const getLimits = async (): Promise<LimitsRecord> => {
  const [row] = await db
    .select({ value: setting.value, updatedAt: setting.updatedAt })
    .from(setting)
    .where(eq(setting.key, LIMITS_KEY))
    .limit(1)
  return { limits: limitsFrom(row?.value), updatedAt: row?.updatedAt ?? null }
}
