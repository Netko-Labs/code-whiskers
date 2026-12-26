import { describe, expect, test } from 'bun:test'
import { changeIn, placeSince, type ReadChange } from '../src/review/delta'
import { movesSince } from '../src/review/delta/fingerprint'

/** Three runs of changed lines, close enough for git to show them together. */
const CLOSE = `diff --git a/src/list.ts b/src/list.ts
index 1a2b3c4d..5e6f7a8b 100644
--- a/src/list.ts
+++ b/src/list.ts
@@ -7,13 +7,13 @@
 line 7
 line 8
 line 9
-line 10
+changed 10
+changed 11
 line 11
 line 12
-line 13
+changed 14
 line 14
 line 15
-line 16
 line 17
 line 18
 line 19
`
/** The same after the base branch wrote a line at the top, and thirty after `line 11` and `line 14`. */
const APART = `diff --git a/src/list.ts b/src/list.ts
index 9c8d7e6f..0a1b2c3d 100644
--- a/src/list.ts
+++ b/src/list.ts
@@ -8,7 +8,8 @@
 line 7
 line 8
 line 9
-line 10
+changed 10
+changed 11
 line 11
 base 1
 base 2
@@ -41,7 +42,7 @@
 base 29
 base 30
 line 12
-line 13
+changed 14
 line 14
 base 31
 base 32
@@ -74,7 +75,6 @@
 base 59
 base 60
 line 15
-line 16
 line 17
 line 18
 line 19
`

const FILE = 'src/list.ts'
/** What a diff changes, as the database gives it back. */
const kept = (diff: string): ReadChange => JSON.parse(JSON.stringify(changeIn(diff)))
const place = (file: string, line: number | null, before = CLOSE, now = APART) => {
  const moves = movesSince(kept(before), kept(now))
  return placeSince({ from: 'a', own: '', raw: null, moves }, file, line)
}

describe('a line of a change that is the same', () => {
  test('is looked for in what is the same', () => {
    expect(kept(APART).fingerprint).toBe(kept(CLOSE).fingerprint)
  })

  test.each([
    ['far above the first run', 3, 4],
    ['right above it', 9, 10],
    ['first in it', 10, 11],
    ['last in it, and near the second', 11, 12],
    ['right below it', 12, 13],
    ['right above the second', 13, 44],
    ['the second', 14, 45],
    ['right below that', 15, 46],
    ['right above where a line was taken out', 16, 77],
    ['right below where it was', 17, 78],
    ['far below the last one', 25, 86],
    ['nowhere in particular', null, null],
  ])('went with the run it is in or nearest to: %s', (_, line, now) => {
    expect(place(FILE, line)).toEqual({ file: FILE, line: now })
  })

  test('stays where it is in a file that the change does not touch', () => {
    expect(place('src/else.ts', 12)).toEqual({ file: 'src/else.ts', line: 12 })
  })

  test.each(['constructor', '__proto__'])('is found in a file named %s', (name) => {
    const [before, now] = [CLOSE, APART].map((diff) => diff.replaceAll(FILE, name))
    expect(place(name, 14, before, now)).toEqual({ file: name, line: 45 })
  })
})
