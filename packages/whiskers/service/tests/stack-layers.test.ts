import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestReviews } from '../src/queries'
import { at, list, pull, review } from './support/pull-list'

const layer = (number: number, stackPosition: number, patch: Parameters<typeof pull>[1] = {}) =>
  pull(number, { title: `Layer ${stackPosition}`, stackNumber: 119, stackPosition, ...patch })

/** What the page of a pull request hears of the layers beside it. */
async function beside(number: number) {
  const page = await getPullRequestReviews(await review(number))
  return { below: page?.pull?.layerBelow, above: page?.pull?.layerAbove }
}

beforeEach(() => emptyTestDatabase(db))

describe('the page of a layer', () => {
  test('leads to the newest review of the one below and of the one above', async () => {
    await db
      .insert(pullRequestTable)
      .values([layer(41, 1), layer(42, 2, { state: 'merged' }), layer(43, 3), layer(44, 4)])
    await review(42, { createdAt: at(1) })
    const newest = await review(42, { createdAt: at(2), headSha: 'head-0', status: 'superseded' })
    expect(await beside(43)).toEqual({
      below: { number: 42, title: 'Layer 2', reviewId: newest },
      above: { number: 44, title: 'Layer 4', reviewId: null },
    })
  })

  test('names none where the stack ends, and none that is only near', async () => {
    await db.insert(pullRequestTable).values([layer(41, 1), layer(43, 3)])
    expect(await beside(41)).toEqual({ below: null, above: null })
    expect(await beside(43)).toEqual({ below: null, above: null })
  })

  test('takes none of another stack, nor of the same number in another repository', async () => {
    await db
      .insert(pullRequestTable)
      .values([
        layer(41, 1, { stackNumber: 7 }),
        layer(42, 2),
        layer(43, 3, { repo: 'api' }),
        layer(44, 3, { owner: 'globex' }),
      ])
    expect(await beside(42)).toEqual({ below: null, above: null })
  })

  test('goes by whom GitHub spoke of last, where two say they are the same layer', async () => {
    await db
      .insert(pullRequestTable)
      .values([
        layer(41, 1),
        layer(42, 2, { updatedAt: at(1) }),
        layer(45, 2, { updatedAt: at(9) }),
        layer(46, 2, { updatedAt: at(5) }),
      ])
    expect((await beside(41)).above?.number).toBe(45)
  })

  test('says nothing of layers for one that stands alone, or whose place is not known', async () => {
    await db
      .insert(pullRequestTable)
      .values([pull(40), layer(41, 1), layer(42, 2, { stackPosition: null })])
    expect(await beside(40)).toEqual({ below: null, above: null })
    expect(await beside(42)).toEqual({ below: null, above: null })
  })
})

test('the list says which layer it is, and keeps to itself when a verdict is looked at', async () => {
  await db.insert(pullRequestTable).values(layer(43, 3, { stackDueAt: at(1) }))
  const [row] = (await list()).pullRequests
  expect(row).toMatchObject({ stackNumber: 119, stackPosition: 3 })
  expect(row).not.toHaveProperty('stackDueAt')
  expect((await getPullRequestReviews(await review(43)))?.pull).not.toHaveProperty('stackDueAt')
})
