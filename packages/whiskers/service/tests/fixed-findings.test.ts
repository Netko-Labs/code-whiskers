import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { allDone, allReviews, endReviews } from './review-run/support'
import { CART, CART_DIFF, CART_LINES, cartChange, ROUNDS, SKIPS, SUMS_ALL } from './support/cart'
import { deliver } from './support/deliver'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { skipsFixed } from './support/rulings'

let pull: PullRequest

const pushed = async () => {
  await deliver(pull)
  await allDone()
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, { ...ROUNDS, severity: 'medium' }]
  await pushed()
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

/** A push that changes the first of the two lines and leaves the other alone. */
async function mendFirstLine(): Promise<void> {
  pull.head = 'aaaaaaa2'
  pull.diff = CART_DIFF.replace(CART_LINES[0], SUMS_ALL)
  pull.delta = cartChange(11, CART_LINES[0], SUMS_ALL)
  pull.raises = () => []
  pull.rules = skipsFixed
  for (const node of pull.threads) node.isOutdated = node.line === SKIPS.line
  await pushed()
}

test('a push that mends a blocker gets its conversation answered and resolved, and no other', async () => {
  await mendFirstLine()
  const [mended, other] = pull.threads
  expect(mended?.isResolved).toBe(true)
  expect(mended?.latest.nodes.at(-1)?.body).toContain('Fixed in aaaaaaa')
  expect(other?.isResolved).toBe(false)
  const last = (await allReviews()).at(-1)
  expect(last).toMatchObject({ round: 2, loopVerdict: 'mergeable' })
  expect(last?.fixedSinceLastRound).toHaveLength(1)
})

test('team memory learns from a serious bug that was mended, once', async () => {
  const lessons = () => pull.toStudio.filter(({ path }) => path === 'memory')
  expect(lessons()).toEqual([])
  await mendFirstLine()
  expect(lessons()).toMatchObject([
    {
      body: {
        repo: 'acme/shop',
        kind: 'lesson',
        body: 'Totals skip the last item (a real high bug here)',
        paths: [CART],
        source: 'fix',
        sourceUrl: expect.stringContaining('/commits/aaaaaaa2'),
      },
    },
  ])
  pull.head = 'aaaaaaa3'
  await pushed()
  expect(lessons()).toHaveLength(1)
})
