import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { CART, CART_DIFF, CART_LINES, cartFile, nameOf, ROUNDS, SKIPS } from './support/cart'
import { inFile } from './support/diff'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { resolveAs, threadOn } from './support/threads'

const BASKET = 'src/basket.ts'
const PRICES = 'lib/prices/sums.ts'
const OTHER_WORDS = 'Half cents of tax add up'
const VAT = 'export const VAT = 0.19'
const HEAD_LINE = 'export function totalOf(items: Item[]) {'
const FOUND = CART_LINES.map((line) => `  ${line}\n`)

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

const raise = (file: string, title: string = ROUNDS.title) => {
  pull.raises = () => [{ ...ROUNDS, file, title }]
}
const resolveTax = () => void resolveAs('ana', threadOn(pull, 12))

/** GitHub leaves the conversations of a file that is gone with its old name, on no line any more. */
function push(diff: string, delta: string, since: Record<string, string> = {}) {
  const head = `aaaaaaa${Number(pull.head.at(-1)) + 1}`
  Object.assign(pull, { head, diff, delta, deltaSince: { base000: diff, ...since } })
  for (const thread of pull.threads) Object.assign(thread, { isOutdated: true, line: null })
  return reviewPush(pull)
}

/**
 * Another name for the cart's file, and a line below the two that were found; `whole` is how the
 * pull request's own diff has it.
 */
function rename(to: string, whole?: string) {
  const names = `a/${CART} b/${to}\nsimilarity index 90%\nrename from ${CART}\nrename to ${to}\n`
  const sides = `--- a/${CART}\n+++ b/${to}\n`
  delete pull.files[CART]
  pull.files[to] = `${cartFile()}\n${VAT}`
  return push(
    whole ??
      `diff --git ${names}index 1a2b3c4d..6e6f7a8b 100644\n${sides}@@ -10,2 +10,5 @@\n ${HEAD_LINE}\n+${FOUND.join('+')} }\n+${VAT}\n`,
    `diff --git ${names}index 5e6f7a8b..6e6f7a8b 100644\n${sides}@@ -11,3 +11,4 @@\n ${FOUND.join(' ')} }\n+${VAT}\n`,
  )
}

describe.each([
  ['somebody resolved', resolveTax],
  ['the console dismissed', () => void pull.dismissed.push(nameOf(ROUNDS))],
])('a blocker that %s is not raised anew where its file is called', (_, settle) => {
  test.each([
    [BASKET, ROUNDS.title],
    [BASKET, OTHER_WORDS],
    [PRICES, ROUNDS.title],
    [PRICES, OTHER_WORDS],
  ])('%s now, as “%s”', async (file, title) => {
    settle()
    raise(file, title)
    const { findings } = await rename(file)
    expect(findings).toMatchObject([{ file, title: SKIPS.title, sinceRound: 1 }])
    expect(pull.threads).toHaveLength(2)
  })
})

test('an answer is kept under the name the file has now', async () => {
  resolveTax()
  const { review } = await rename(BASKET)
  expect(review.answered).toMatchObject([{ title: ROUNDS.title, file: BASKET }])
})

test('it holds in a push that comes after the one with the new name', async () => {
  resolveTax()
  await rename(BASKET)
  const { diff, delta } = pull
  const more = '+export const REDUCED = 0.05\n'
  raise(BASKET, OTHER_WORDS)
  const { findings } = await push(
    diff.replace('+10,5', '+10,6') + more,
    inFile(BASKET, `@@ -12,3 +12,4 @@\n ${FOUND[1]} }\n ${VAT}\n${more}`),
    { aaaaaaa1: delta.replace('+11,4', '+11,5') + more },
  )
  expect(findings).toMatchObject([{ file: BASKET, title: SKIPS.title }])
  expect(pull.threads).toHaveLength(2)
})

test('it holds after a force-push too, which leaves no commit to compare with', async () => {
  resolveTax()
  pull.isRewritten = true
  raise(BASKET)
  const { findings } = await rename(BASKET)
  expect(findings).toMatchObject([{ title: SKIPS.title }])
  expect(pull.threads).toHaveLength(2)
})

test('it holds where the pull request has it as one file gone and another one new', async () => {
  resolveTax()
  raise(BASKET, OTHER_WORDS)
  const whole = `${cartFile()}\n${VAT}`.split('\n').map((line) => `+${line}\n`)
  const gone = `diff --git a/${CART} b/${CART}\ndeleted file mode 100644\n--- a/${CART}\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-export {}\n`
  const made = `diff --git a/${BASKET} b/${BASKET}\nnew file mode 100644\n--- /dev/null\n+++ b/${BASKET}\n@@ -0,0 +1,${whole.length} @@\n${whole.join('')}`
  const { findings } = await rename(BASKET, gone + made)
  expect(findings).toMatchObject([{ title: SKIPS.title }])
  expect(pull.threads).toHaveLength(2)
})

test('it says nothing of the same lines in another file, where its own is as it was', async () => {
  resolveTax()
  const copied = `diff --git a/${PRICES} b/${PRICES}\nnew file mode 100644\n--- /dev/null\n+++ b/${PRICES}\n@@ -0,0 +1,2 @@\n+${FOUND.join('+')}`
  const takenBack = inFile(CART, `@@ -10,4 +10,2 @@\n ${HEAD_LINE}\n-${FOUND.join('-')} }\n`)
  pull.raises = () => [{ ...ROUNDS, file: PRICES, line: 2 }]
  pull.files[PRICES] = FOUND.join('')
  const { findings } = await push(copied, takenBack + copied)
  const tax = findings.find(({ title }) => title === ROUNDS.title)
  expect(tax).toMatchObject({ file: PRICES, sinceRound: 2 })
  expect(pull.threads).toHaveLength(3)
})

test('one that nobody answered is told once more, where its code is now', async () => {
  raise(BASKET)
  const { findings } = await rename(BASKET)
  expect(findings.map(({ file, sinceRound }) => [file, sinceRound])).toEqual([
    [BASKET, 1],
    [BASKET, 1],
  ])
  expect(pull.threads).toHaveLength(3)
})
