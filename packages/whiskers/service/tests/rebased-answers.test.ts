import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import { CART, CART_DIFF, CART_LINES, cartChange, cartFile, ROUNDS, SKIPS } from './support/cart'
import { contract } from './support/contract'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { resolveAs, threadOn } from './support/threads'

const BASKET = 'src/basket.ts'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  Object.assign(pull, { diff: CART_DIFF, deltaSince: { base000: CART_DIFF } })
  pull.files[CART] = cartFile()
  pull.raises = () => [SKIPS, ROUNDS]
  await reviewPush(pull)
  pull.raises = () => []
})
afterEach(() => mock.restore())

/** The same change, ten lines further down on newer code of the base branch. */
function rebase(head = 'aaaaaaa2') {
  const diff = pull.diff.replace('1a2b3c4d..', '2a2b3c4d..').replace('-10,2 +10,4', '-20,2 +20,4')
  Object.assign(pull, { head, isRewritten: true, diff, deltaSince: { base000: diff } })
  pull.files[CART] = `${'//\n'.repeat(10)}${pull.files[CART]}`
  return reviewPush(pull)
}

/** The base branch is merged in, which gave the file another name and a line at its top. */
function mergeBase() {
  const diff = CART_DIFF.replaceAll(CART, BASKET)
    .replace('1a2b3c4d..', '2a2b3c4d..')
    .replace('-10,2 +10,4', '-11,2 +11,4')
  const delta = `diff --git a/${CART} b/${BASKET}\nsimilarity index 95%\nrename from ${CART}\nrename to ${BASKET}\n--- a/${CART}\n+++ b/${BASKET}\n@@ -1,1 +1,2 @@\n+// 0\n // line 1\n`
  const deltaSince = { base000: diff }
  Object.assign(pull, { head: 'aaaaaaa2', diff, delta, deltaSince, hasMerge: true })
  pull.files[BASKET] = cartFile('// 0')
  return reviewPush(pull)
}

test('a blocker opened again before a rebase is open where its line is now', async () => {
  const thread = resolveAs('ana', threadOn(pull, 12))
  await applyDecision(REF)
  resolveAs(null, thread)
  await rebase()
  const { blockers = [] } = (await contract()) ?? {}
  expect(blockers.map(({ title, line }) => [title, line])).toEqual([
    [SKIPS.title, 21],
    [ROUNDS.title, 22],
  ])
})

test('what was settled on a line that a push had changed is not raised anew after a rebase', async () => {
  const [, tax] = CART_LINES
  const thread = Object.assign(threadOn(pull, 12), { isOutdated: true, line: null })
  pull.raises = () => [ROUNDS]
  const diff = CART_DIFF.replace(tax, `${tax} // cents`)
  const delta = cartChange(12, tax, `${tax} // cents`)
  Object.assign(pull, { head: 'aaaaaaa2', diff, delta, deltaSince: { base000: diff } })
  pull.files[CART] = cartFile().replace(tax, `${tax} // cents`)
  await reviewPush(pull)
  resolveAs('ana', thread)
  expect((await applyDecision(REF)).state).toBe('updated')

  pull.raises = () => [{ ...ROUNDS, line: 22, title: 'Half cents of tax add up' }]
  await rebase('aaaaaaa3')
  expect(pull.threads).toHaveLength(2)
  expect((await contract())?.blockers.map(({ title }) => title)).toEqual([SKIPS.title])
})

test.each([
  ['rebased', () => rebase(), { file: CART, line: 22 }],
  ['merged with a base that moved it', mergeBase, { file: BASKET, line: 13 }],
])(
  'one resolved just before its change is %s is kept where its line is now',
  async (_, push, at) => {
    resolveAs('ana', threadOn(pull, 12))
    const { review } = await push()
    expect(review.answered).toMatchObject([
      { title: ROUNDS.title, ...at, answer: { how: 'resolved', by: 'ana' } },
    ])
  },
)
