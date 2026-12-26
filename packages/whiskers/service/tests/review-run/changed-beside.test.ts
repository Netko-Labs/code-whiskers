import { describe, expect, test } from 'bun:test'
import {
  allDone,
  allReviews,
  checkOf,
  type FakePull,
  filesShown,
  found,
  last,
  merged,
  model,
  openNow,
  readWith,
  rebased,
  said,
  sha,
  useFakeWorld,
} from './support'

const CART = 'src/cart.ts'
const MOVED = 'src/shop/cart.ts'
const TAX = `diff --git a/src/tax.ts b/src/tax.ts
index 3a608a3..341fd85 100644
--- a/src/tax.ts
+++ b/src/tax.ts
@@ -1,5 +1,6 @@
 export const RATE = 0.2
 
 export function tax(net: number) {
-  return net * RATE
+  const cents = Math.round(net * RATE * 100)
+  return cents / 100
 }
`

/** What the pull request changes: in the cart two lines under those of the base branch. */
const change = (ids: string, items: string) => `diff --git a/src/cart.ts b/src/cart.ts
index ${ids} 100644
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -2,5 +2,6 @@ import type { Item } from './types'
 
 export function total(items: ${items}) {
   const net = items.reduce((sum, item) => sum + item.price, 0)
-  return net
+  const cents = Math.round(net * 100)
+  return cents / 100
 }
${TAX}`

/** What git shows between the two commits when the base branch wrote the first of those lines anew. */
const push = (ids: string, was: string, now: string) => `diff --git a/src/cart.ts b/src/cart.ts
index ${ids} 100644
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -1,6 +1,6 @@
 import type { Item } from './types'
 
-export function total(items: ${was}) {
+export function total(items: ${now}) {
   const net = items.reduce((sum, item) => sum + item.price, 0)
   const cents = Math.round(net * 100)
   return cents / 100
`

const BEFORE = change('5c025b2..bbdf537', 'Item[]')
const AFTER = change('ea42337..b675798', 'readonly Item[]')
const MERGED = push('bbdf537..b675798', 'Item[]', 'readonly Item[]')

/** Another name for the cart, or another mode, and none of its lines. */
const NAMED = `diff --git a/${CART} b/${MOVED}
similarity index 100%
rename from ${CART}
rename to ${MOVED}
`
const MODED = `diff --git a/${CART} b/${CART}
old mode 100644
new mode 100755
`

/** On the line that rounds the total. */
const evidence = 'const cents = Math.round('
const low = { evidence, severity: 'low' } as const

useFakeWorld()

describe('a line that the base branch writes beside the lines of the author', () => {
  test.each([
    ['merge', (pull: FakePull) => merged(pull, 'b', MERGED, AFTER)],
    ['rebase', (pull: FakePull) => rebased(pull, 'b', AFTER)],
  ])('has the file read again by a %s, and is no push of theirs', async (_, brings) => {
    const pull = await readWith({ diff: BEFORE }, found('cart', 5, low), found('tax', 4, low))
    model.findings = [found('cart', 5, low)]
    await brings(pull)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[CART]])
    expect(model.prompts.at(-1)).toContain('## What is read again')
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve', deltaFrom: sha('a') })
    expect((await last())?.summary).toStartWith(
      'The same change as in aaaaaaa, with 1 file read again that the base branch changed as well: `src/cart.ts`.',
    )
    expect(checkOf(sha('b'))?.output?.title).toEndWith(
      'the same change as in aaaaaaa, with 1 file read again',
    )
    expect((await openNow()).sort()).toEqual([`low ${CART}:5`, 'low src/tax.ts:4'])
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
  })

  test('hands nobody the pull request, however often it does so under an open blocker', async () => {
    const pull = await readWith({ diff: BEFORE }, found('cart', 5, { evidence }))
    let was = 'Item[]'
    for (const letter of 'bcdef') {
      const now = `Item${letter.toUpperCase()}[]`
      const ids = `${letter}000000..${letter}111111`
      await merged(pull, letter, push(ids, was, now), change(ids, now))
      await allDone()
      was = now
    }
    expect(filesShown().slice(1)).toEqual(Array.from({ length: 5 }, () => [CART]))
    const reviews = await allReviews()
    expect(reviews.map(({ round }) => round)).toEqual([1, 1, 1, 1, 1, 1])
    expect(reviews.at(-1)).toMatchObject({ loopVerdict: 'needs_changes' })
    expect(await openNow()).toEqual([`high ${CART}:5`])
  })
})

test.each([
  ['name', MOVED, NAMED, BEFORE.replaceAll(CART, MOVED)],
  ['mode', CART, MODED, BEFORE.replace('5c025b2..bbdf537 100644', '5c025b2..bbdf537 100755')],
])(
  'another %s that the base branch gives a file is nothing to read, and no push of the author',
  async (_, file, push, diff) => {
    const pull = await readWith({ diff: BEFORE }, found('cart', 5, low))
    await merged(pull, 'b', push, diff)
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve', model: null })
    expect((await last())?.summary).toBe(
      'Nothing reviewable of this pull request changed since aaaaaaa; the last review still stands.',
    )
    expect(await openNow()).toEqual([`low ${file}:5`])
  },
)

test.each([
  ['name', MOVED, NAMED],
  ['mode', CART, MODED],
])(
  'what the base branch writes in a file that the author gives only another %s is not read',
  async (_, file, given) => {
    const theirs = `diff --git a/${file} b/${file}
index 5c025b2..a2ffe2a 100644
--- a/${file}
+++ b/${file}
@@ -1,6 +1,6 @@
 import type { Item } from './types'
 
-export function total(items: Item[]) {
+export function total(items: readonly Item[]) {
   const net = items.reduce((sum, item) => sum + item.price, 0)
   return net
 }
`
    const pull = await readWith({ diff: given + TAX })
    await merged(pull, 'b', theirs)
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({
      round: 1,
      verdict: 'approve',
      summary: 'The same change as in aaaaaaa, so it was not read again; that review still stands.',
    })
  },
)

test('the name that the author gives a file the same merge brings is read, and a push of theirs', async () => {
  const brought = `diff --git a/${MOVED} b/${MOVED}
new file mode 100644
index 0000000..5c025b2
--- /dev/null
+++ b/${MOVED}
@@ -0,0 +1 @@
+export const CART = 'cart'
`
  const pull = await readWith({ diff: TAX })
  await merged(pull, 'b', brought, NAMED + TAX)
  await allDone()
  expect(model.prompts).toHaveLength(2)
  expect(model.prompts.at(-1)).toContain(`rename to ${MOVED}`)
  expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
})
