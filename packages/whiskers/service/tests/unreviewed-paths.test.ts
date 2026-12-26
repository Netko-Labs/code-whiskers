import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { CheckRerunEventSchema } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, loopStatus, rerunCheck } from '../src/review'
import { BRIEF_MARKER } from '../src/review/brief'
import { CHECK_NAME } from '../src/review/constants'
import { allDone, allReviews, endReviews } from './review-run/support'
import { CART, CART_DIFF, CART_LINES, cartChange, nameOf, ROUNDS, SKIPS } from './support/cart'
import { blockers, contract } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { inFile, newFile, tooLong } from './support/diff'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { skipsFixed } from './support/rulings'

const SCHEMA = 'src/schema.ts'
const CART_ADDED = `@@ -0,0 +1,3 @@\n+export function totalOf(items: Item[]) {\n+  ${CART_LINES[0]}\n+}\n`
const NAMED = `Not reviewed, as set under Repositories in CodeWhiskers: \`${SCHEMA}\`.`

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF + tooLong(SCHEMA)
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const list = (...unreviewedPaths: string[]) => {
  pull.settings = { unreviewedPaths }
}
const push = async (head: string, delta: string, diff = pull.diff + delta) => {
  pull.head = head
  pull.delta = delta
  pull.diff = diff
  pull.slices.length = 0
  await deliverAndWait(pull)
}
const pressRerun = async () => {
  pull.slices.length = 0
  await rerunCheck(
    CheckRerunEventSchema.parse({
      action: 'rerequested',
      check_run: { name: CHECK_NAME, head_sha: pull.head, external_id: String(REF.prNumber) },
      repository: { id: 900, full_name: `${REF.owner}/${REF.repo}` },
    }),
  )
  await allDone()
}
const newest = async () => (await allReviews()).at(-1)
const check = () => pull.checks.at(-1)
const brief = () => pull.comments.find(({ body }) => body.includes(BRIEF_MARKER))?.body
const shown = () => pull.slices.join('')

describe('a file too long to read holds the merge', () => {
  beforeEach(() => deliverAndWait(pull))

  test('until somebody lists it and presses Re-run: the same commit is green', async () => {
    expect(check()).toMatchObject({ head: pull.head, conclusion: 'failure' })
    expect(await contract()).toMatchObject({ verdict: 'needs_human', incomplete: {} })

    list(SCHEMA)
    await pressRerun()
    expect(shown()).toContain(CART)
    expect(shown()).not.toContain(SCHEMA)
    expect(await newest()).toMatchObject({ diffScope: 'full', unreadFiles: [], verdict: 'approve' })
    expect(check()).toMatchObject({ head: pull.head, conclusion: 'success' })
  })

  test('or until the push after that, which is read for what it changes', async () => {
    list(SCHEMA)
    await push('bbbbbbb1', newFile('src/small.ts', 3))
    expect(shown()).toContain('src/small.ts')
    expect(shown()).not.toContain(CART)
    expect(await newest()).toMatchObject({ diffScope: 'delta', loopVerdict: 'mergeable' })
    expect(check()).toMatchObject({ head: 'bbbbbbb1', conclusion: 'success' })
  })
})

describe('a file on the list', () => {
  test('is listed by the path it has, brackets and all', async () => {
    const page = 'app/[slug]/page.tsx'
    await push('bbbbbbb1', tooLong(page), CART_DIFF + tooLong(page))
    expect(check()).toMatchObject({ head: 'bbbbbbb1', conclusion: 'failure' })

    list(page)
    await pressRerun()
    expect(check()).toMatchObject({ head: 'bbbbbbb1', conclusion: 'success' })
    expect(brief()).toContain(
      `Not reviewed, as set under Repositories in CodeWhiskers: \`${page}\`.`,
    )
  })

  test('is named wherever somebody reads the verdict, as long as it is part of the change', async () => {
    list(SCHEMA)
    await deliverAndWait(pull)
    for (const head of ['aaaaaaa1', 'bbbbbbb1']) {
      if (head !== pull.head) await push(head, newFile('src/small.ts', 3))
      expect(check()?.output.title).toStartWith('Ready to merge')
      expect(check()?.output.summary).toContain(NAMED)
      expect(check()?.output.text).toContain('"remarks": [')
      expect(brief()).toContain(NAMED)
      expect((await newest())?.remarks).toEqual([NAMED])
      expect(await contract()).toMatchObject({ head, verdict: 'mergeable', remarks: [NAMED] })
      expect(await loopStatus(REF)).toMatchObject({ remarks: [NAMED] })
    }
    expect(pull.reviews.at(-1)?.body).toContain(NAMED)
  })

  test('is named by the push that brings nothing else, and then nothing is read', async () => {
    pull.diff = CART_DIFF
    list(SCHEMA)
    await deliverAndWait(pull)
    expect(await newest()).toMatchObject({ verdict: 'approve', remarks: [] })
    await push('bbbbbbb1', tooLong(SCHEMA))
    expect(pull.slices).toEqual([])
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', remarks: [NAMED] })
    expect(check()).toMatchObject({ head: 'bbbbbbb1', conclusion: 'success' })
    expect(check()?.output.summary).toContain(NAMED)
    expect(brief()).toContain(NAMED)
  })

  test('is named once, also where its folder passes for build output', async () => {
    pull.diff = CART_DIFF + newFile('build/release.ts', 3)
    list('build/**')
    await deliverAndWait(pull)
    expect((await newest())?.remarks).toEqual([NAMED.replace(SCHEMA, 'build/release.ts')])
  })

  test('is still named once a decision has turned the check green', async () => {
    pull.raises = () => [SKIPS]
    list(SCHEMA)
    await deliverAndWait(pull)
    pull.dismissed = [nameOf(SKIPS)]
    expect(await applyDecision(REF)).toMatchObject({ contract: { remarks: [NAMED] } })
    expect(check()).toMatchObject({ conclusion: 'success' })
    expect(check()?.output.summary).toContain(NAMED)
  })

  test('is not blamed on lock files when it was all there was to read', async () => {
    pull.diff = tooLong(SCHEMA) + newFile('bun.lock', 3)
    list(SCHEMA)
    await deliverAndWait(pull)
    expect(pull.slices).toEqual([])
    const review = await newest()
    expect(review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable', remarks: [NAMED] })
    expect(review?.summary).toBe(
      'Nothing was read — all there was to review here is on this repository’s list of what is not reviewed.',
    )
  })

  test('raises nothing, and a blocker that was open there stays open until it is settled', async () => {
    pull.diff = CART_DIFF
    pull.raises = () => [SKIPS]
    await deliverAndWait(pull)
    list(CART, SCHEMA)
    pull.raises = () => [ROUNDS]
    const others = [SCHEMA, 'src/small.ts'].map((file) => newFile(file, 3))
    await push('bbbbbbb1', cartChange(11, 'a()', 'b()') + others.join(''))
    expect(shown()).not.toContain(`+++ b/${CART}`)
    expect(await blockers()).toEqual([SKIPS.title])
    expect(check()).toMatchObject({ conclusion: 'failure' })
    expect(pull.questions).toEqual([])
    const why = 'this file is not reviewed'
    expect((await contract())?.blockers).toMatchObject([{ title: SKIPS.title, not_checked: why }])
    expect(check()?.output.summary).toContain(why)

    pull.rules = skipsFixed
    pull.files[CART] = `${'\n'.repeat(10)}  const total = items.reduce(add, 0)`
    await push('ccccccc1', cartChange(11, 'b()', 'c()'))
    expect(pull.questions).toEqual([])
    expect(await blockers()).toEqual([SKIPS.title])
    list(SCHEMA)
    pull.raises = () => []
    await push('ddddddd1', newFile('src/one.ts', 1))
    expect(pull.questions).toHaveLength(1)
    expect(await blockers()).toEqual([])
    expect(check()).toMatchObject({ conclusion: 'success' })
  })

  test('lets go of its blocker once the pull request no longer changes it', async () => {
    pull.diff = CART_DIFF
    pull.raises = () => [SKIPS]
    await deliverAndWait(pull)
    list(CART)
    pull.raises = () => []
    const small = newFile('src/small.ts', 3)
    await push('bbbbbbb1', cartChange(11, CART_LINES[0], 'takenBack()') + small, small)
    expect(pull.questions).toEqual([])
    expect(await blockers()).toEqual([])
    expect(check()).toMatchObject({ head: 'bbbbbbb1', conclusion: 'success' })
  })

  test.each([
    ['moved', `similarity index 100%\nrename from ${CART}\nrename to gen/cart.ts\n`],
    ['written anew', `new file mode 100644\n--- /dev/null\n+++ b/gen/cart.ts\n${CART_ADDED}`],
  ])('takes the blocker along that was open in the code %s to it', async (_how, change) => {
    pull.diff = CART_DIFF
    pull.raises = () => [SKIPS]
    list('gen/**')
    await deliverAndWait(pull)
    expect(await blockers()).toEqual([SKIPS.title])
    pull.raises = () => []
    const moved = `diff --git a/${CART} b/gen/cart.ts\n${change}`
    await push('bbbbbbb1', moved, CART_DIFF.replaceAll(CART, 'gen/cart.ts'))
    expect(await newest()).toMatchObject({
      headSha: 'bbbbbbb1',
      remarks: [NAMED.replace(SCHEMA, 'gen/cart.ts')],
    })
    expect(await blockers()).toEqual([SKIPS.title])
    expect(check()).toMatchObject({ head: 'bbbbbbb1', conclusion: 'failure' })
  })

  test('that somebody takes off it is read by the next push, with all it had changed', async () => {
    pull.diff = CART_DIFF + newFile(SCHEMA, 5)
    list(SCHEMA)
    await deliverAndWait(pull)
    expect(shown()).not.toContain(SCHEMA)
    list()
    await push('bbbbbbb1', newFile('src/small.ts', 3))
    expect(shown()).toContain('+const total5 = add(5, previous)')
    expect(await newest()).toMatchObject({ diffScope: 'full', remarks: [] })
  })

  test('that comes off it is read by a push of docs alone as well', async () => {
    pull.diff = CART_DIFF + newFile(SCHEMA, 5)
    pull.changedSince = ['README.md']
    const readme = inFile('README.md', '@@ -1,1 +1,2 @@\n # Shop\n+Carts of one are refused.\n')
    pull.settings = { unreviewedPaths: [SCHEMA], isDocsOnlySkipped: true }
    await deliverAndWait(pull)
    await push('bbbbbbb1', readme)
    expect(shown()).toBe('')
    expect(await newest()).toMatchObject({ diffScope: 'docs', remarks: [NAMED] })

    pull.settings = { isDocsOnlySkipped: true }
    await push('ccccccc1', readme)
    expect(shown()).toContain('+const total5 = add(5, previous)')
    expect(await newest()).toMatchObject({ diffScope: 'full', remarks: [] })
  })

  test('that comes off it is read though it was never named, and another takes its place', async () => {
    const generated = Array.from({ length: 7 }, (_, at) => `gen/${at}.ts`)
    pull.diff = CART_DIFF + generated.map((file) => newFile(file, 2)).join('')
    list('gen/**')
    await deliverAndWait(pull)
    expect((await newest())?.remarks.join()).not.toContain('gen/6.ts')
    list('gen/**', '!gen/6.ts', CART)
    await push('bbbbbbb1', newFile('src/small.ts', 3))
    expect(shown()).toContain('+++ b/gen/6.ts')
    expect(await newest()).toMatchObject({ diffScope: 'full' })
  })
})

test.each([
  ['gen/run.ts', 'as it is', ''],
  ['dist/run.ts', 'as it is', ''],
  ['gen/run.ts', 'with a change of its own', '@@ -90,1 +90,1 @@\n-old()\n+changed()\n'],
])('a push that moves %s to the code, %s, has all of it read', async (from, _how, change) => {
  list('gen/**')
  pull.diff = CART_DIFF + newFile(from, 5)
  await deliverAndWait(pull)
  const move = `diff --git a/${from} b/src/run.ts\nrename from ${from}\nrename to src/run.ts\n${change}`
  await push('bbbbbbb1', move, CART_DIFF + newFile('src/run.ts', 5))
  expect(shown()).toContain('+const total5 = add(5, previous)')
})
