import { beforeEach, expect, test } from 'bun:test'
import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { updateReviewerSettings } from '../src/mutations'

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'mina', name: 'Mina', email: 'mina@example.test' })
})

test('a change leaves what somebody else changed meanwhile, and null lets go of it', async () => {
  await updateReviewerSettings('mina', { verifyModel: 'off', effort: 'high' })
  const { settings } = await updateReviewerSettings('mina', { effort: null, maxTurns: 12 })
  expect(settings).toMatchObject({ verifyModel: 'off', effort: null, maxTurns: 12 })
})
