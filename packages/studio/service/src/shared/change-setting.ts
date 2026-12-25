import { setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import type { SettingChange } from './types'

/**
 * Writes a setting over what it holds by now, so of two people who save at once neither takes the
 * other's change back. The row is there before it is locked: a missing one locks nobody out.
 */
export const changeSetting = async <T>(
  userId: string,
  key: string,
  change: (stored: unknown) => T,
): Promise<SettingChange<T>> =>
  await db.transaction(async (tx) => {
    await tx.insert(setting).values({ key, value: {}, updatedBy: userId }).onConflictDoNothing()
    const [row] = await tx
      .select({ value: setting.value })
      .from(setting)
      .where(eq(setting.key, key))
      .for('update')
    const value = change(row?.value)
    const updatedAt = new Date()
    await tx
      .update(setting)
      .set({ value, updatedBy: userId, updatedAt })
      .where(eq(setting.key, key))
    return { value, updatedAt }
  })
