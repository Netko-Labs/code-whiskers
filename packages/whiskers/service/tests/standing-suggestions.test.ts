import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { requestAnotherReview, requestReview } from '../src/review'
import { allDone, endReviews } from './review-run/support'
import {
  CART,
  CART_DIFF,
  CART_LINES,
  cartChange,
  cartFinding,
  nameOf,
  ROUNDS,
  SKIPS,
} from './support/cart'
import { contract } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { inFile } from './support/diff'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { allOpen } from './support/rulings'

const HINT = cartFinding(1, { severity: 'medium', title: 'Tax is not rounded to cents' })
const IN_CENTS = 'const tax = Math.trunc(total * rate)'
const HELD_BACK = cartFinding(1, {
  severity: 'medium',
  title: 'Cents are cut off instead of rounded',
  evidence: IN_CENTS,
})
const TOTAL =
  '@@ -10,1 +10,2 @@\n function totalOf() {\n+  const total = items.slice(1).reduce(add, 0)\n'
const TAX = '@@ -200,1 +201,2 @@\n function taxOf() {\n+  const tax = total * rate\n'
const TAX_GONE = '@@ -201,2 +201,1 @@\n function taxOf() {\n-  const tax = total * rate\n'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

async function pushed(head: string, raises: LlmFinding[] = []) {
  pull.head = head
  pull.raises = () => raises
  pull.slices.length = 0
  await deliverAndWait(pull)
}
const left = async () => {
  const { round, blockers, suggestions } = (await contract()) ?? {}
  return {
    round,
    blockers: blockers?.map(({ title }) => title),
    suggestions: suggestions?.map(({ title, line }) => `${title}:${line}`),
  }
}

describe('a suggestion nobody answered stays while a blocker is checked again', () => {
  beforeEach(async () => {
    await pushed('aaaaaaa1', [SKIPS, HINT])
  })

  test('after a push that changed only docs, unless somebody dismissed it', async () => {
    pull.settings = { isDocsOnlySkipped: true }
    pull.changedSince = ['README.md']
    pull.delta = inFile('README.md', '@@ -1,1 +1,2 @@\n # Shop\n+Carts of one are refused.\n')
    await pushed('bbbbbbb1')
    expect(pull.slices).toEqual([])
    expect(await left()).toEqual({
      round: 1,
      blockers: [SKIPS.title],
      suggestions: [`${HINT.title}:12`],
    })

    pull.dismissed = [nameOf(HINT)]
    await pushed('ccccccc1')
    expect(await left()).toMatchObject({ blockers: [SKIPS.title], suggestions: [] })
  })

  test('after a merge from the base branch, on the line it has by then', async () => {
    pull.delta = inFile(CART, '@@ -1,2 +1,4 @@\n import a\n+import b\n+import c\n import d\n')
    await pushed('bbbbbbb1')
    expect(pull.slices).toEqual([])
    expect(await left()).toMatchObject({ round: 1, suggestions: [`${HINT.title}:14`] })
  })

  test('but not once a push took its file back out of the pull request', async () => {
    pull.delta = pull.diff.replaceAll('\n+', '\n-').replace('+10,4', '+10,2')
    pull.diff = inFile('README.md', '@@ -1,1 +1,2 @@\n # Shop\n+Carts of one are refused.\n')
    await pushed('bbbbbbb1')
    expect(pull.slices).toEqual([])
    expect(await left()).toMatchObject({ round: 1, blockers: [], suggestions: [] })
  })
})

describe('of a file with two changes, one of which a push took back', () => {
  const takeBack = async () => {
    Object.assign(pull, { diff: inFile(CART, TOTAL), delta: inFile(CART, TAX_GONE) })
    await pushed('bbbbbbb1')
    expect(pull.slices).toEqual([])
  }

  beforeEach(() => {
    pull.diff = inFile(CART, `${TOTAL}${TAX}`)
  })

  test('a suggestion goes with its line, and one on the other stays', async () => {
    const other = cartFinding(0, { severity: 'low', title: 'The name says nothing of tax' })
    await pushed('aaaaaaa1', [SKIPS, other, { ...HINT, line: 202 }])
    expect((await left()).suggestions).toHaveLength(2)
    await takeBack()
    expect(await left()).toEqual({
      round: 1,
      blockers: [SKIPS.title],
      suggestions: [`${other.title}:11`],
    })
  })

  test('a blocker is looked at where it stood', async () => {
    await pushed('aaaaaaa1', [{ ...ROUNDS, line: 202 }])
    pull.files[CART] = `${`// ${'-'.repeat(300)}\n`.repeat(200)}function taxOf() {\n}\n`
    await takeBack()
    expect(pull.questions.at(-1)).toContain('201: function taxOf() {')
  })
})

test('a suggestion stays when an agent asks for the check that failed beside it', async () => {
  await pushed('aaaaaaa1', [SKIPS])
  pull.diff = CART_DIFF.replace(CART_LINES[1], IN_CENTS)
  pull.delta = cartChange(12, CART_LINES[1], IN_CENTS)
  pull.rules = () => {
    throw new Error('The operation timed out.')
  }
  await pushed('bbbbbbb1', [HELD_BACK])
  expect((await contract())?.blockers).toMatchObject([{ not_checked: expect.any(String) }])

  pull.rules = allOpen
  await requestAnotherReview(REF, requestReview)
  await allDone()
  expect((await contract())?.blockers).toMatchObject([{ still_missing: expect.any(String) }])
  expect(await left()).toMatchObject({ round: 2, suggestions: [`${HELD_BACK.title}:12`] })
})
