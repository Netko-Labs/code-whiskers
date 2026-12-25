import { beforeEach, describe, expect, test } from 'bun:test'
import type { Limits } from '@code-whiskers/studio-domain'
import { setting, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { updateLimits } from '../src/mutations'
import { getLimits, getReviewerSecrets } from '../src/queries'

const INHERITED: Limits = {
  maxConcurrentReviews: null,
  errorRetentionDays: null,
  telemetryRetentionDays: null,
  ingestErrorsPerMinute: null,
  ingestTelemetryPerMinute: null,
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'mina', name: 'Mina', email: 'mina@example.test' })
})

describe('limits', () => {
  test('inherit until someone sets one, and again once it is cleared', async () => {
    expect(await getLimits()).toEqual({ limits: INHERITED, updatedAt: null })
    const set = { ...INHERITED, errorRetentionDays: 365 }
    await updateLimits('mina', set)
    expect((await getLimits()).limits).toEqual(set)
    await updateLimits('mina', INHERITED)
    expect((await getLimits()).limits).toEqual(INHERITED)
  })

  test('one at a time leave what somebody else changed meanwhile, also the very first two', async () => {
    await Promise.all([
      updateLimits('mina', { maxConcurrentReviews: 5 }),
      updateLimits('mina', { errorRetentionDays: 90 }),
    ])
    const { limits } = await updateLimits('mina', { telemetryRetentionDays: 14 })
    expect(limits).toEqual({
      ...INHERITED,
      maxConcurrentReviews: 5,
      errorRetentionDays: 90,
      telemetryRetentionDays: 14,
    })
  })

  test('reach the worker with the reviewer settings it already asks for', async () => {
    const limits = {
      maxConcurrentReviews: 5,
      errorRetentionDays: 365,
      telemetryRetentionDays: 14,
      ingestErrorsPerMinute: 1_200,
      ingestTelemetryPerMinute: 60_000,
    }
    await updateLimits('mina', limits)
    expect((await getReviewerSecrets()).limits).toEqual(limits)
  })

  test('saved without one of them, as an older tab does, keep that one', async () => {
    await updateLimits('mina', { ...INHERITED, errorRetentionDays: 30, ingestErrorsPerMinute: 50 })
    const { limits } = await updateLimits('mina', { errorRetentionDays: null })
    expect(limits).toEqual({ ...INHERITED, ingestErrorsPerMinute: 50 })
    await updateLimits('mina', { maxConcurrentReviews: 4 })
    expect((await getLimits()).limits).toEqual({ ...limits, maxConcurrentReviews: 4 })
  })

  test('a row written before a limit existed leaves that one inherited', async () => {
    await db.insert(setting).values({ key: 'instance.limits', value: { errorRetentionDays: 30 } })
    expect((await getLimits()).limits).toEqual({ ...INHERITED, errorRetentionDays: 30 })
  })
})
