import { describe, expect, test } from 'bun:test'
import { changeIn, knownAfter, placeSince, type ReadChange, sameChange } from '../src/review/delta'
import { movesSince, rebasedFiles } from '../src/review/delta/fingerprint'

const CART = `diff --git a/src/cart.ts b/src/cart.ts
index 1a2b3c4d..5e6f7a8b 100644
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -10,3 +10,4 @@ export function total(items: Item[]) {
 const rate = 2
-return sum(items)
+const net = sum(items)
+return net * rate
 }
@@ -40,2 +41,3 @@ export function tax(net: number) {
 const share = 0.2
+const cents = net * share
 return share
`
const LOGO = `diff --git a/logo.png b/logo.png
index 1a2b3c4d..5e6f7a8b 100644
Binary files a/logo.png and b/logo.png differ
`
const RENAMED = `diff --git a/src/old.ts b/src/new.ts
similarity index 96%
rename from src/old.ts
rename to src/new.ts
index 1a2b3c4d..5e6f7a8b 100644
--- a/src/old.ts
+++ b/src/new.ts
@@ -3,2 +3,3 @@
 const a = 1
+const b = 2
 const c = 3
`
const LINKED = `diff --git a/CLAUDE.md b/CLAUDE.md
deleted file mode 100644
index 1a2b3c4d..00000000
--- a/CLAUDE.md
+++ /dev/null
@@ -1,1 +0,0 @@
-# Rules
diff --git a/CLAUDE.md b/CLAUDE.md
new file mode 120000
index 00000000..5e6f7a8b
--- /dev/null
+++ b/CLAUDE.md
@@ -0,0 +1,1 @@
+AGENTS.md
\\ No newline at end of file
`
/** git cannot write the name as it is. */
const QUOTED = CART.replaceAll('a/src/cart.ts', '"a/src/caf\\303\\251.ts"').replaceAll(
  'b/src/cart.ts',
  '"b/src/caf\\303\\251.ts"',
)
/** The same change after the file grew above it, and between its two places. */
const MOVED = CART.replace('index 1a2b3c4d..5e6f7a8b', 'index 9c8d7e6f..0a1b2c3d')
  .replace('@@ -10,3 +10,4 @@', '@@ -14,3 +14,4 @@')
  .replace('@@ -40,2 +41,3 @@', '@@ -50,2 +51,3 @@')

const fingerprintOf = (diff: string) => changeIn(diff)?.fingerprint
/** What a diff changes, as the database gives it back. */
const kept = (diff: string): ReadChange => JSON.parse(JSON.stringify(changeIn(diff)))

describe('a change is known again', () => {
  test.each([
    ['at other lines, from other versions of its files', CART, MOVED],
    ['with its files in another order', CART + RENAMED, RENAMED + CART],
    ['when more of a renamed file stayed', RENAMED, RENAMED.replace('96%', '88%')],
  ])('%s', (_, before, now) => {
    expect(fingerprintOf(before)).toMatch(/^[0-9a-f]{64}$/)
    expect(fingerprintOf(now)).toBe(fingerprintOf(before))
  })

  test.each([
    ['a line of it', CART, ['net * rate', 'net / rate']],
    ['a line beside it', CART, [' const share = 0.2', ' const share = 0.3']],
    ['the function around it', CART, ['tax(net: number)', 'tax(net: bigint)']],
    ['its file', CART, ['src/cart.ts', 'src/basket.ts']],
    ['the mode of its file', CART, ['100644', '100755']],
    [
      'the end of its file',
      CART,
      [' return share\n', ' return share\n\\ No newline at end of file\n'],
    ],
    ['the picture it brings', LOGO, ['5e6f7a8b', '5e6f7a8c']],
    ['the name a file had', RENAMED, ['src/old.ts', 'src/older.ts']],
  ] as const)('but not when %s is another one', (_, change, [said, instead]) => {
    expect(change).toContain(said)
    expect(fingerprintOf(change.replaceAll(said, instead))).not.toBe(fingerprintOf(change))
  })

  test('but not with a file more, or less', () => {
    const [one, two] = [fingerprintOf(CART), fingerprintOf(CART + LOGO)]
    expect(one).not.toBe(two)
    expect(fingerprintOf(LOGO)).not.toBe(two)
  })

  test.each([
    ['nothing changed', ''],
    ['a part of it cannot be read', CART.replace('@@ -40,2 +41,3 @@', '@@ here @@')],
    ['nobody says which version of a file it was made to', CART.replace(/index .*\n/, '')],
  ])('but never when %s', (_, diff) => {
    expect(changeIn(diff)).toBeNull()
  })

  test('with the versions of each file before and after it, and where its parts begin', () => {
    expect(changeIn(CART + RENAMED + LOGO)?.files).toEqual({
      'src/cart.ts': { from: '1a2b3c4d', to: '5e6f7a8b', starts: [10, 41] },
      'src/new.ts': { from: '1a2b3c4d', to: '5e6f7a8b', starts: [3] },
    })
  })

  test.each([
    [
      'none that is what it was, however short its ids are',
      ['1a2b3c4d..5e6f7a8b', '1a2b3c4..5e6f7a8'],
      [],
    ],
    ['one that was another before it', ['1a2b3c4d..', '1a2b3c4e..'], ['src/cart.ts']],
    ['one that only looks the same before it', ['..5e6f7a8b', '..5e6f7a8c'], ['src/cart.ts']],
    ['no answer when a part of it moved in the same version', ['+41,3', '+42,3'], null],
  ] as const)('and of its files counts as rebased %s', (_, [said, instead], files) => {
    const [then, now] = [CART, CART.replace(said, instead)].map(changeIn)
    if (!then || !now) throw new Error('nothing changed')
    expect(now.fingerprint).toBe(then.fingerprint)
    expect(rebasedFiles(then, now)).toEqual(files as string[] | null)
  })
})

describe('of a change that is the same', () => {
  const Files = [CART, RENAMED, QUOTED, LINKED]
  const all = Files.join('')
  const readAgain = (now: string) => {
    const [then, change] = [changeIn(all), changeIn(now)]
    if (!then || !change) throw new Error('nothing changed')
    return sameChange('a', now, then, change)?.own
  }
  /** On another version of the file. */
  const rebased = (section: string) => section.replace('1a2b3c4d..', '9c8d7e6f..')

  test.each([
    ['of any other', CART],
    ['of one that it renames', RENAMED],
    ['of one whose name git quotes', QUOTED],
    ['of one that it makes a link', LINKED],
  ])('that part is read again which is about a file of another version: %s', (_, file) => {
    const now = Files.map((one) => (one === file ? rebased(one) : one)).join('')
    expect(readAgain(now)).toBe(rebased(file))
  })

  test('nothing is read again on the same versions, and all where the change is another one', () => {
    expect(readAgain(all)).toBe('')
    expect(readAgain(Files.map(rebased).join(''))).toBe(Files.map(rebased).join(''))
    expect(readAgain(all.replace('net * rate', 'net / rate'))).toBeUndefined()
    expect(readAgain(all.replace('+41,3', '+42,3'))).toBeUndefined()
  })
})

describe('of a change that a push brought a part of, and that part alone was read', () => {
  const [read, merged] = [changeIn(CART + RENAMED), changeIn(MOVED + RENAMED + QUOTED)]
  const fromAfter = (before: string, now: string, push: string) =>
    Object.entries(knownAfter({ readChange: kept(before) }, changeIn(now), push)?.files ?? {}).map(
      ([file, { from }]) => `${file} ${from}`,
    )

  test('a file of another version by now keeps the one it was read on, and nothing else', () => {
    const known = knownAfter({ readChange: read }, merged, QUOTED)
    expect(known?.fingerprint).toBe(merged?.fingerprint as string)
    expect(known?.files).toEqual({
      ...merged?.files,
      'src/cart.ts': { from: '1a2b3c4d', to: '0a1b2c3d', starts: [14, 51] },
    })
  })

  test('also under the name it has since, unless the change had a file of that name', () => {
    const shop = (diff: string) => diff.replaceAll('src/cart.ts', 'src/shop.ts')
    const push = MOVED.replaceAll('b/src/cart.ts', 'b/src/shop.ts')
    expect(fromAfter(CART, shop(MOVED), push)).toEqual(['src/shop.ts 1a2b3c4d'])
    const two = CART + shop(CART).replace('1a2b3c4d', '7d7d7d7d')
    expect(fromAfter(two, shop(MOVED), push)).toEqual(['src/shop.ts 7d7d7d7d'])
  })

  test('one that is new in it has the version the push was made to, and is none without a push', () => {
    const push = MOVED.replace('9c8d7e6f', '7d7d7d7d')
    expect(fromAfter(LOGO, MOVED, push)).toEqual(['src/cart.ts 7d7d7d7d'])
    expect(fromAfter(LOGO, LINKED, LINKED)).toEqual(['CLAUDE.md 1a2b3c4d'])
    expect(fromAfter(LOGO, MOVED, RENAMED)).toEqual([])
  })

  test.each(['constructor', '__proto__'])('nor is one lost that is named %s', (name) => {
    const named = (diff: string) => diff.replaceAll('src/cart.ts', name)
    expect(fromAfter(named(CART), named(MOVED), '')).toEqual([`${name} 1a2b3c4d`])
  })

  test('nothing is known when the review before was not sure of it, or this push is not', () => {
    expect(knownAfter({ readChange: null }, merged, QUOTED)).toBeNull()
    expect(knownAfter({ readChange: { fingerprint: 'x' } as ReadChange }, merged, '')).toBeNull()
    expect(knownAfter({ readChange: read }, null, QUOTED)).toBeNull()
  })
})

describe('a line of a change that is the same', () => {
  const place = (file: string, line: number | null, before = CART, now = MOVED) => {
    const moves = movesSince(kept(before), kept(now))
    return placeSince({ from: 'a', own: '', raw: null, moves }, file, line)
  }

  test.each([
    ['in its first part', 12, 16],
    ['in its second part', 42, 52],
    ['below the last one', 60, 70],
    ['above the first one', 3, 3],
    ['nowhere in particular', null, null],
  ])('went with the hunk it is in: %s', (_, line, now) => {
    expect(place('src/cart.ts', line)).toEqual({ file: 'src/cart.ts', line: now })
  })

  test('stays where it is in a file that the change does not touch', () => {
    expect(place('src/else.ts', 12)).toEqual({ file: 'src/else.ts', line: 12 })
  })

  test.each(['constructor', '__proto__'])('is found in a file named %s', (name) => {
    const [before, now] = [CART, MOVED].map((diff) => diff.replaceAll('src/cart.ts', name))
    expect(place(name, 12, before, now)).toEqual({ file: name, line: 16 })
  })
})
