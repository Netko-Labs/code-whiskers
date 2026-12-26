import { describe, expect, test } from 'bun:test'
import { changeIn, mergedFiles, type ReadChange, sameChange } from '../src/review/delta'
import { rebasedFiles } from '../src/review/delta/fingerprint'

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
    ['beside another line', CART, CART.replace(' const share = 0.2', ' const share = 0.3')],
    ['in another function', CART, CART.replace('tax(net: number)', 'tax(net: bigint)')],
    [
      'above another end of its file',
      CART,
      CART.replace(' return share\n', ' return share\n\\ No newline at end of file\n'),
    ],
  ])('%s', (_, before, now) => {
    expect(fingerprintOf(before)).toMatch(/^[0-9a-f]{64}$/)
    expect(fingerprintOf(now)).toBe(fingerprintOf(before))
  })

  test.each([
    ['a line of it', CART, ['net * rate', 'net / rate']],
    ['its file', CART, ['src/cart.ts', 'src/basket.ts']],
    ['the mode of its file', CART, ['100644', '100755']],
    ['the end of a line', LINKED, ['+AGENTS.md\n\\ No newline at end of file\n', '+AGENTS.md\n']],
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
      'src/cart.ts': { from: '1a2b3c4d', to: '5e6f7a8b', starts: [11, 42], lengths: [2, 1] },
      'src/new.ts': { from: '1a2b3c4d', to: '5e6f7a8b', starts: [4], lengths: [1] },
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

/** On another version of the file. */
const rebased = (section: string) => section.replace('1a2b3c4d..', '9c8d7e6f..')
const shop = (diff: string) => diff.replaceAll('src/cart.ts', 'src/shop.ts')

describe('of a change that is the same', () => {
  const Files = [CART, RENAMED, QUOTED, LINKED]
  const all = Files.join('')
  const readAgain = (now: string) => {
    const [then, change] = [changeIn(all), changeIn(now)]
    if (!then || !change) throw new Error('nothing changed')
    return sameChange('a', then, change)?.again
  }

  test.each([
    ['any other', CART, 'src/cart.ts'],
    ['one that it renames', RENAMED, 'src/new.ts'],
    ['one whose name git quotes', QUOTED, 'src/café.ts'],
    ['one that it makes a link', LINKED, 'CLAUDE.md'],
  ])('a file of another version is read again: %s', (_, file, name) => {
    const now = Files.map((one) => (one === file ? rebased(one) : one)).join('')
    expect(readAgain(now)).toEqual([name])
  })

  test('nothing is read again on the same versions, and all where the change is another one', () => {
    expect(readAgain(all)).toEqual([])
    expect(readAgain(Files.map(rebased).join(''))).toHaveLength(4)
    expect(readAgain(all.replace('net * rate', 'net / rate'))).toBeUndefined()
    expect(readAgain(all.replace('+41,3', '+42,3'))).toBeUndefined()
  })
})

describe('of a push without a merge', () => {
  const [gone = '', added = ''] = LINKED.split(/^(?=diff)/m)
  const inOld = (section: string) => section.replaceAll('CLAUDE.md', 'src/old.ts')
  const inNew = (section: string) => section.replaceAll(/CLAUDE.md|src\/cart.ts/g, 'src/new.ts')
  /** Goes on in the file that the change renames. */
  const Push = inNew(CART).replace('1a2b3c4d..5e6f7a8b', '5e6f7a8b..0a1b2c3d')
  const files = (before: string, now: string, push = Push) => {
    const read = { readChange: kept(before) }
    return mergedFiles(read, changeIn(now), { raw: push, own: push, hasMerge: false })
  }

  test('a file is read again that shows another change since the base branch was written anew', () => {
    const cart = { again: ['src/cart.ts'], begun: [], paired: [] }
    expect(files(RENAMED + CART, RENAMED + rebased(CART))).toEqual(cart)
    expect(files(RENAMED, RENAMED + rebased(CART))).toEqual(cart)
    expect(files(RENAMED, RENAMED + added, Push + inOld(added)).again).toEqual(['CLAUDE.md'])
  })

  test('nor does another file that was made from the same version stand for it', () => {
    const cart = { again: ['src/cart.ts'], begun: [], paired: [] }
    expect(files(RENAMED, RENAMED + CART, '')).toEqual(cart)
    expect(files(rebased(CART) + RENAMED, CART + RENAMED, '')).toEqual(cart)
    expect(Object.values(files(RENAMED, RENAMED + CART)).flat()).toEqual(['src/cart.ts'])
  })

  test('but one that is in the push is the author’s', () => {
    const theirs = { again: [], begun: ['src/new.ts'], paired: [] }
    expect(files(RENAMED, rebased(RENAMED))).toEqual(theirs)
  })

  test('one that has its old name in the diff, now that the new one is not like it, is only shown', () => {
    const paired = { again: [], begun: ['src/new.ts'], paired: ['src/old.ts'] }
    expect(files(RENAMED, inOld(gone) + inNew(added))).toEqual(paired)
  })

  test('and so is one that the push gives a new name, with so much new that it is gone', () => {
    const old = CART.replaceAll('src/cart.ts', 'src/old.ts')
    const push = RENAMED.replace('1a2b3c4d..5e6f7a8b', '5e6f7a8b..0a1b2c3d')
    const paired = { again: [], begun: ['src/new.ts'], paired: ['src/old.ts'] }
    expect(files(old, inOld(gone) + inNew(added), push)).toEqual(paired)
    expect(files(old, RENAMED, push)).toEqual({ again: [], begun: [], paired: [] })
  })
})

describe('of a change that a merge brought into a push', () => {
  const files = (before: string, now: string, raw = '', own = '') =>
    mergedFiles({ readChange: kept(before) }, changeIn(now), { raw, own })
  const again = (before: string, now: string, raw?: string) => files(before, now, raw).again
  const toShop = (diff: string) => diff.replaceAll('b/src/cart.ts', 'b/src/shop.ts')

  test('a file made from another version by now is read again, and no other', () => {
    expect(again(CART + RENAMED, MOVED + RENAMED)).toEqual(['src/cart.ts'])
    expect(again(CART, CART.replace('1a2b3c4d..5e6f7a8b', '1a2b3c4..0a1b2c3'))).toEqual([])
  })

  test('also under the name it has since, unless the change had a file of that name', () => {
    expect(again(CART, shop(MOVED), toShop(MOVED))).toEqual(['src/shop.ts'])
    expect(again(CART, shop(CART), toShop(CART))).toEqual([])
    expect(again(CART + rebased(shop(CART)), shop(MOVED), toShop(MOVED))).toEqual([])
  })

  test('one that is new in it only where the push was made to another version, or has none of it', () => {
    expect(again(LOGO, MOVED, MOVED)).toEqual([])
    expect(again(LOGO, LINKED, LINKED)).toEqual([])
    expect(again(LOGO, MOVED, CART)).toEqual(['src/cart.ts'])
    expect(again(LOGO, MOVED, RENAMED)).toEqual(['src/cart.ts'])
  })

  test('but one that is new in it and has lines of the author in the push is theirs', () => {
    expect(files(LOGO, MOVED, CART, CART)).toMatchObject({ again: [], begun: ['src/cart.ts'] })
    expect(files(CART, MOVED, CART, CART)).toMatchObject({ again: ['src/cart.ts'], begun: [] })
    const [now, push] = [shop(MOVED), toShop(MOVED)]
    expect(files(CART, now, push, push)).toMatchObject({ again: ['src/shop.ts'], begun: [] })
  })

  test.each(['constructor', '__proto__'])('nor is one lost that is named %s', (name) => {
    const named = (diff: string) => diff.replaceAll('src/cart.ts', name)
    expect(again(named(CART), named(MOVED))).toEqual([name])
  })

  test('also when the review before did not keep how many lines a run has', () => {
    const file = { from: '1a2b3c4d', to: '5e6f7a8b', starts: [11, 42] }
    const readChange = { fingerprint: 'x', files: { 'src/cart.ts': file } }
    const { again: files } = mergedFiles({ readChange }, changeIn(MOVED), { raw: '', own: '' })
    expect(files).toEqual(['src/cart.ts'])
  })

  test('none is when the review before was not sure of it, or this push is not', () => {
    const [change, push] = [changeIn(MOVED), { raw: '', own: '' }]
    const none = { again: [], begun: [], paired: [] }
    const broken = { fingerprint: 'x' } as ReadChange
    expect(mergedFiles({ readChange: null }, change, push)).toEqual(none)
    expect(mergedFiles({ readChange: broken }, change, push)).toEqual(none)
    expect(mergedFiles({ readChange: kept(CART) }, null, push)).toEqual(none)
  })
})
