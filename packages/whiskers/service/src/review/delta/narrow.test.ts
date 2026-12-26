import { describe, expect, test } from 'bun:test'
import { changeIn } from './fingerprint'
import { narrowDelta } from './narrow'
import { isWrittenIn, placeAfter } from './place'

const file = (path: string, ...hunks: string[]) =>
  `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n${hunks.join('')}`

const OWN =
  '@@ -59,3 +60,4 @@ export function total() {\n   let sum = 0\n+  sum += last\n   return sum\n }\n'
const THEIRS = '@@ -2,2 +2,3 @@\n import a\n+import b\n import c\n'

/** The pull request adds one line to the cart, at line 61 of its head. */
const PR_DIFF =
  file(
    'src/cart.ts',
    '@@ -58,3 +60,4 @@ export function total() {\n   let sum = 0\n+  sum += last\n   return sum\n }\n',
  ) + file('src/new.ts', '@@ -0,0 +1,2 @@\n+export const A = 1\n+export const B = 2\n')

describe('narrowDelta after a merge from the base branch', () => {
  test('drops other people’s files and hunks, and keeps the pull request’s', () => {
    const delta = file('src/cart.ts', THEIRS, OWN) + file('src/billing.ts', THEIRS)
    expect(narrowDelta(delta, PR_DIFF)).toBe(file('src/cart.ts', OWN))
  })

  test('is empty when the push only brought the base branch in', () => {
    const delta = file('src/cart.ts', THEIRS) + file('src/billing.ts', THEIRS)
    expect(narrowDelta(delta, PR_DIFF)).toBe('')
  })

  test('keeps a removal next to a line the pull request changes', () => {
    const removal = '@@ -60,3 +60,2 @@\n   let sum = 0\n-  sum -= first\n   sum += last\n'
    const elsewhere = '@@ -90,3 +90,2 @@\n a\n-b\n c\n'
    expect(narrowDelta(file('src/cart.ts', removal, elsewhere), PR_DIFF)).toBe(
      file('src/cart.ts', removal),
    )
  })

  test('keeps a removal at the end of the file, after the last line there is', () => {
    const removal =
      '@@ -1,3 +1,2 @@\n export const A = 1\n export const B = 2\n-export const C = 3\n'
    const delta = file('src/new.ts', removal)
    expect(narrowDelta(delta, PR_DIFF)).toBe(delta)
  })

  test('keeps a file the pull request deletes', () => {
    const deleted = (hunk: string) =>
      `diff --git a/src/old.ts b/src/old.ts\ndeleted file mode 100644\n--- a/src/old.ts\n+++ /dev/null\n${hunk}`
    const delta = deleted('@@ -1,2 +0,0 @@\n-export const OLD = 1\n-export const OLDER = 2\n')
    const own = deleted('@@ -1 +0,0 @@\n-export const OLD = 1\n')
    expect(narrowDelta(delta, PR_DIFF + own)).toBe(delta)
  })

  test.each([
    ['deleted', 'src/rate.ts', 'deleted file mode 100644\n'],
    ['renamed', 'src/theirs.ts', 'rename from src/rate.ts\nrename to src/theirs.ts\n'],
  ])('keeps a file told as %s that the other diff has as the old name of one', (_, path, told) => {
    const gone = `diff --git a/src/rate.ts b/${path}\n${told}--- a/src/rate.ts\n`
    const copy =
      'diff --git a/src/rate.ts b/src/rates.ts\nrename from src/rate.ts\nrename to src/rates.ts\n'
    expect(narrowDelta(gone, PR_DIFF)).toBe('')
    expect(narrowDelta(gone, PR_DIFF + copy)).toBe(gone)
  })

  test('keeps a file that the pull request had added, and git pairs with one of the base branch', () => {
    const added = (from: string) =>
      `diff --git a/src/rate.ts b/src/rate.ts\nindex ${from}..8f9b0bc 100644\n@@ -0,0 +1 @@\n+export const RATE = 0.2\n`
    const gone =
      'diff --git a/src/rate.ts b/src/theirs.ts\nrename from src/rate.ts\nrename to src/theirs.ts\n'
    expect(narrowDelta(gone, PR_DIFF, changeIn(added('16e5f1c')))).toBe('')
    expect(narrowDelta(gone, PR_DIFF, changeIn(added('0000000')))).toBe(gone)
    expect(narrowDelta(file('src/rate.ts', THEIRS), PR_DIFF, changeIn(added('0000000')))).toBe('')
  })

  test('keeps a file whose name git quotes, however the other diff writes it', () => {
    const quoted = `diff --git "a/a\\tb.ts" "b/a\\tb.ts"\n--- "a/a\\tb.ts"\n+++ "b/a\\tb.ts"\n${THEIRS}`
    expect(narrowDelta(quoted, PR_DIFF)).toBe(quoted)
  })

  test.each([
    ['mode', 'src/cart.ts', 'old mode 100644\nnew mode 100755\n'],
    ['name', 'src/shop.ts', 'rename from src/cart.ts\nrename to src/shop.ts\n'],
  ])('keeps another %s of a file only when the pull request gives it', (_, path, given) => {
    const push = `diff --git a/src/cart.ts b/${path}\n${given}`
    const own = PR_DIFF.replaceAll('src/cart.ts', path)
    expect(narrowDelta(push, own)).toBe('')
    expect(narrowDelta(push, own.replace('--- a/', `${given}--- a/`))).toBe(push)
    expect(narrowDelta(push, own.replace('--- a/', 'new file mode 100755\n--- a/'))).toBe(push)
  })

  test.each([
    ['mode', 'src/rate.ts', 'old mode 100644\nnew mode 100755\n'],
    ['name', 'src/rates.ts', 'rename from src/rate.ts\nrename to src/rates.ts\n'],
  ])('says only the %s of a file the push brings, when that is the author’s', (_, path, given) => {
    const brought = file(path, '@@ -0,0 +1 @@\n+export const RATE = 0.2\n')
    const own = `diff --git a/src/rate.ts b/${path}\n${given}`
    const push = brought.replace('--- a/', 'new file mode 100755\n--- a/')
    expect(narrowDelta(push, PR_DIFF)).toBe('')
    expect(narrowDelta(push, PR_DIFF + own)).toBe(own)
  })

  test('drops the lines of a file the pull request only renames, and keeps its name', () => {
    const named = 'similarity index 90%\nrename from src/rate.ts\nrename to src/rates.ts\n'
    const own = `${PR_DIFF}diff --git a/src/rate.ts b/src/rates.ts\n${named.replace('90%', '100%')}`
    const push = file('src/rates.ts', THEIRS)
    const pushWithName = push.replace('--- a/', `${named}--- a/`)
    expect(narrowDelta(push, own)).toBe('')
    expect(narrowDelta(pushWithName, own)).toBe(pushWithName.replace(THEIRS, ''))
    expect(narrowDelta(push, `${own}Binary files a/x and b/x differ\n`)).toBe(push)
  })

  test('keeps a line put back that the pull request had taken out, in a file by another name', () => {
    const [was, is] = ['src/refund.ts', 'src/refunds.ts']
    const refunds = (from: string, to: string, ids: string, hunk: string) =>
      `diff --git a/${from} b/${to}\nsimilarity index 88%\nrename from ${from}\nrename to ${to}\nindex ${ids} 100644\n--- a/${from}\n+++ b/${to}\n${hunk}`
    const checks = (sizes: string, sign: string) =>
      `@@ ${sizes} @@ import type { Order } from './types'\n \n export function canRefund(order: Order) {\n   if (!order.isPaid) return false\n${sign}  if (order.isClosed) return false\n   return true\n }\n \n`
    const read = refunds(was, is, '16e5f1c..8f9b0bc', checks('-2,7 +2,6', '-'))
    const back = refunds(is, was, '8f9b0bc..16e5f1c', checks('-2,6 +2,7', '+'))
    expect(narrowDelta(back, PR_DIFF)).toBe('')
    expect(narrowDelta(back, PR_DIFF, changeIn(read))).toBe(back)
  })

  test('tells hunks apart by git’s lines, not by a carriage return in the code', () => {
    const hunk = OWN.replace('sum += last', "say('\r@@ -900,1 +900,1 @@')")
    expect(narrowDelta(file('src/cart.ts', hunk), PR_DIFF)).toBe(file('src/cart.ts', hunk))
  })

  test('keeps a file whole when GitHub sends no patch of it for either side', () => {
    const unsent =
      'diff --git a/src/huge.ts b/src/huge.ts\n[modified; 21000 changed lines, but GitHub sends no patch for them.]\n'
    const sent = file('src/huge.ts', THEIRS)
    expect(narrowDelta(sent, PR_DIFF + unsent)).toBe(sent)
    expect(narrowDelta(unsent, PR_DIFF + sent)).toBe(unsent)
  })
})

describe('where a line went', () => {
  const delta = file('src/cart.ts', THEIRS, OWN)

  test('it moves with what was added above it, and leaves its place when the push rewrote it', () => {
    expect(placeAfter(delta, 'src/cart.ts', 1)).toEqual({ file: 'src/cart.ts', line: 1 })
    expect(placeAfter(delta, 'src/cart.ts', 3)).toEqual({ file: 'src/cart.ts', line: 4 })
    expect(placeAfter(file('a.ts', '@@ -4,3 +4,3 @@\n x\n-y\n+z\n w\n'), 'a.ts', 5)).toEqual({
      file: 'a.ts',
      line: null,
      near: 5,
    })
    expect(placeAfter(delta, 'src/other.ts', 12)).toEqual({ file: 'src/other.ts', line: 12 })
  })

  test('it follows a renamed file, and ends with a deleted one', () => {
    const renamed =
      'diff --git a/a.ts b/b.ts\nsimilarity index 100%\nrename from a.ts\nrename to b.ts\n'
    const deleted =
      'diff --git a/a.ts b/a.ts\ndeleted file mode 100644\n--- a/a.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n'
    expect(placeAfter(renamed, 'a.ts', 7)).toEqual({ file: 'b.ts', line: 7 })
    expect(placeAfter(deleted, 'a.ts', 1)).toEqual({ file: 'a.ts', line: null })
  })

  test('a line is the push’s own when it wrote it, and not when it only shows it', () => {
    const written = file('src/cart.ts', '@@ -4,3 +4,4 @@\n x\n-y\n+z\n+z too\n w\n')
    const own = [4, 5, 6, 7].filter((line) => isWrittenIn(written, 'src/cart.ts', line))
    expect(own).toEqual([5, 6])
    expect(isWrittenIn(written, 'src/other.ts', 5)).toBe(false)
  })
})
