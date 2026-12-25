import { describe, expect, test } from 'bun:test'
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

  test('keeps a file whose name git quotes, however the other diff writes it', () => {
    const quoted = `diff --git "a/a\\tb.ts" "b/a\\tb.ts"\n--- "a/a\\tb.ts"\n+++ "b/a\\tb.ts"\n${THEIRS}`
    expect(narrowDelta(quoted, PR_DIFF)).toBe(quoted)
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
