import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { REVIEW_STATUSES } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getLastReviews } from '../src/queries'
import { at, finding, review } from './support/pull-list'

beforeEach(() => emptyTestDatabase(db))

const lastOf = async (statuses: string[] = [...REVIEW_STATUSES]) =>
  new Map((await getLastReviews(statuses)).map(({ repo, lastReview }) => [repo, lastReview.id]))

describe('getLastReviews', () => {
  test('finds the last review of a repository behind any number of others', async () => {
    const quiet = await review(1, { repo: 'quiet', createdAt: at(0) })
    await finding(quiet, { severity: 'critical' })
    for (let number = 1; number <= 501; number += 1) {
      await review(number, { repo: 'busy', createdAt: at(number) })
    }
    const last = await review(1, { repo: 'busy', createdAt: at(600), status: 'running' })
    expect(await lastOf()).toEqual(
      new Map([
        ['busy', last],
        ['quiet', quiet],
      ]),
    )
    const [found] = (await getLastReviews(['completed'])).filter(({ repo }) => repo === 'quiet')
    expect(found).toMatchObject({ owner: 'acme', lastReview: { findingCount: 1 } })
  })

  test('is the newest one in a status the reader knows', async () => {
    const read = await review(1, { createdAt: at(1) })
    await review(1, { createdAt: at(2), status: 'superseded' })
    expect(await lastOf(['completed', 'postponed'])).toEqual(new Map([['shop', read]]))
    expect(await lastOf(['postponed'])).toEqual(new Map())
  })
})
