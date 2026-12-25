import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { loopStatus, requestAnotherReview, requestReview } from '../src/review'
import { allDone, allReviews, endReviews } from './review-run/support'
import { CART, CART_DIFF, CART_LINES, cartFinding, ROUNDS, SKIPS, SUMS_ALL } from './support/cart'
import { contract } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { newFile, tooLong } from './support/diff'
import { timedOut } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { skipsFixed } from './support/rulings'

const breaks = () => {
  throw timedOut()
}

let pull: PullRequest

async function pushed(head: string) {
  pull.head = head
  await deliverAndWait(pull)
}
/** A coding agent asks for another review over MCP, and waits for it. */
async function askAgain() {
  const answer = await requestAnotherReview(REF, requestReview)
  await allDone()
  return answer
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

describe('a section no model answered for', () => {
  const missed = { skipped: 1, total: 2, reason: 'no_answer', files: ['src/b.ts'] }
  const inA = { file: 'src/a.ts', line: 3, evidence: 'const total3 = add(3, previous)' }

  beforeEach(async () => {
    pull.diff = newFile('src/a.ts', 200) + newFile('src/b.ts', 200)
    pull.raises = (diff) => (diff.includes('src/b.ts') ? breaks() : [])
    await pushed('aaaaaaa1')
  })

  test('is told to whoever acts on the verdict, though nothing blocks', async () => {
    expect(await contract()).toMatchObject({
      verdict: 'needs_changes',
      blockers: [],
      incomplete: missed,
    })
    expect(await loopStatus(REF)).toMatchObject({ verdict: 'needs_changes', incomplete: missed })
    const output = pull.checks.at(-1)?.output
    const gap = '1 of 2 sections could not be reviewed'
    expect(output?.title).toBe(`Needs changes — round 1 · ${gap} · no findings`)
    expect(output?.summary).toStartWith(
      `**Needs changes** (\`needs_changes\`) · round 1 · 0 open blockers · ${gap}`,
    )
    expect(output?.text).toContain('"incomplete": {')
  })

  test('is read when an agent asks again, for the same commit', async () => {
    pull.raises = () => []
    pull.slices.length = 0
    expect(await loopStatus(REF)).toMatchObject({ mayAskAgain: true })
    expect(await askAgain()).toMatchObject({ state: 'started' })
    expect(pull.slices).toHaveLength(2)
    const read = await contract()
    expect(read).toMatchObject({ verdict: 'mergeable', head: 'aaaaaaa1', round: 1 })
    expect(read).not.toHaveProperty('incomplete')
    expect(await loopStatus(REF)).toMatchObject({ incomplete: null, mayAskAgain: false })
    expect(await askAgain()).toEqual({ error: expect.stringContaining('already reviewed') })
  })

  test('is no push that left a blocker standing, however often it is asked for', async () => {
    pull.raises = (diff) => (diff.includes('src/b.ts') ? breaks() : [cartFinding(0, inA)])
    await pushed('aaaaaaa2')
    const standing = { verdict: 'needs_changes', round: 2, blockers: 1, incomplete: missed }
    expect(await loopStatus(REF)).toMatchObject(standing)
    await askAgain()
    await askAgain()
    expect(await loopStatus(REF)).toMatchObject(standing)
  })

  test('is not offered while reviews are paused', async () => {
    pull.settings.isWatched = false
    expect(await loopStatus(REF)).toMatchObject({ incomplete: missed, mayAskAgain: false })
    expect(await askAgain()).toEqual({ error: expect.stringContaining('paused') })
  })

  test('is not asked for without end', async () => {
    await askAgain()
    await askAgain()
    expect(await loopStatus(REF)).toMatchObject({ incomplete: missed, mayAskAgain: false })
    expect(await askAgain()).toEqual({ error: expect.stringContaining('reviewed 3 times') })
    expect(await allReviews()).toHaveLength(3)
  })
})

test('a file too long to read is for a person, and no agent asks for it again', async () => {
  pull.diff = tooLong()
  await pushed('aaaaaaa1')
  expect(await contract()).toMatchObject({
    verdict: 'needs_human',
    incomplete: { reason: 'too_long', files: ['src/big.ts'] },
  })
  expect(pull.checks.at(-1)?.output.title).toBe(
    'Needs a person — round 1 · 1 file not read in full · no findings',
  )
  expect(await askAgain()).toEqual({ error: expect.stringContaining('to a person') })
  expect(await allReviews()).toHaveLength(1)
})

test('a blocker nobody could check again is looked at when an agent asks, and nothing else is', async () => {
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await pushed('aaaaaaa1')
  pull.raises = () => [ROUNDS]
  pull.diff = CART_DIFF.replace(CART_LINES[0], SUMS_ALL)
  pull.delta = CART_DIFF.replace(CART_LINES[0], SUMS_ALL)
  pull.files[CART] = `${'\n'.repeat(10)}  ${SUMS_ALL}\n`
  pull.rules = breaks
  await pushed('aaaaaaa2')
  expect((await contract())?.blockers).toMatchObject([
    { title: SKIPS.title, not_checked: 'the model did not answer in time' },
    { title: ROUNDS.title },
  ])

  pull.rules = skipsFixed
  pull.slices.length = 0
  pull.questions.length = 0
  expect(await askAgain()).toMatchObject({ state: 'started' })
  expect(pull.slices).toEqual([])
  expect(pull.questions).toEqual([expect.stringContaining('Blockers of earlier rounds: 1.')])
  expect(await contract()).toMatchObject({ round: 2, blockers: [{ title: ROUNDS.title }] })
  expect(pull.threads).toMatchObject([{ isResolved: true }, { isResolved: false }])
  expect(pull.checks.at(-1)).toMatchObject({ head: 'aaaaaaa2', conclusion: 'failure' })
})
