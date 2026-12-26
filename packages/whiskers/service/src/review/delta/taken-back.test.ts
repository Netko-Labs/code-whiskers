import { describe, expect, test } from 'bun:test'
import { changeIn } from './fingerprint'
import { narrowDelta } from './narrow'
import type { ReadChange } from './types'

type Side = { name?: string; id: string }

const FILE = 'src/cart.ts'
const section = (from: Side, to: Side, ...hunks: string[]) => {
  const [one, other] = [from.name ?? FILE, to.name ?? from.name ?? FILE]
  const renamed = one === other ? '' : `rename from ${one}\nrename to ${other}\n`
  const ids = `index ${from.id}..${to.id} 100644`
  return `diff --git a/${one} b/${other}\n${renamed}${ids}\n--- a/${one}\n+++ b/${other}\n${hunks.join('')}`
}
const [BASE, READ, NOW] = [{ id: '1a2b3c4d' }, { id: '5e6f7a8b' }, { id: '9c8d7e6f' }]
const BASE_NOW = { id: '0f1e2d3c' }

const CHECKED = '@@ -4,2 +4,3 @@\n use(log)\n+use(onlyAdmins)\n use(orders)\n'
const UNCHECKED = '@@ -4,3 +4,2 @@\n use(log)\n-use(onlyAdmins)\n use(orders)\n'
const PRICED = '@@ -40,2 +41,3 @@\n const net = 1\n+const tax = 2\n return net\n'
const PRICED_ALONE = PRICED.replace('+41,3', '+40,3')
const THEIRS = '@@ -90,2 +89,3 @@\n const a = 1\n+const b = 2\n const c = 3\n'

const read = changeIn(section(BASE, READ, CHECKED, PRICED))
/** What a review kept that ran before a run of lines was told from those around it. */
const ofHunks: ReadChange = {
  fingerprint: 'x',
  files: { [FILE]: { from: BASE.id, to: READ.id, starts: [4, 41] } },
}

describe('what a push takes back of a change that was read', () => {
  test.each([
    ['', read],
    [', whatever an older review kept of its lines', ofHunks],
  ])('is the author’s where the base branch left the file alone%s', (_, known) => {
    const [push, now] = [section(READ, NOW, UNCHECKED), section(BASE, NOW, PRICED_ALONE)]
    expect(narrowDelta(push, now, known)).toBe(push)
    expect(narrowDelta(push, now.replace('1a2b3c4d..', '1a2b3c4..'), known)).toBe(push)
    const name = 'src/shop.ts'
    const [renamed, since] = [
      section(READ, { ...NOW, name }, UNCHECKED),
      section(BASE, { ...NOW, name }, PRICED_ALONE),
    ]
    expect(narrowDelta(renamed, since, known)).toBe(renamed)
  })

  test('is told from what the base branch did in that file by where it stood', () => {
    const push = section(READ, NOW, UNCHECKED, THEIRS)
    const now = section(BASE_NOW, NOW, PRICED_ALONE)
    expect(narrowDelta(push, now, read)).toBe(section(READ, NOW, UNCHECKED))
    expect(narrowDelta(push, now, ofHunks)).toBe('')
    expect(narrowDelta(push, now)).toBe('')
  })

  test('may be the rest of some lines of which the base branch has taken over the first', () => {
    const added =
      '@@ -4,2 +4,5 @@\n use(log)\n+use(session)\n+use(onlyAdmins)\n+use(audit)\n use(orders)\n'
    const cut = '@@ -5,4 +5,3 @@\n use(session)\n use(onlyAdmins)\n-use(audit)\n use(orders)\n'
    const known = changeIn(section(BASE, READ, added, PRICED))
    const now = section(BASE_NOW, NOW, PRICED)
    expect(narrowDelta(section(READ, NOW, cut, THEIRS), now, known)).toBe(section(READ, NOW, cut))
  })

  test('is looked for under the name that the file had then', () => {
    const [name, other] = ['src/shop.ts', { ...BASE_NOW, name: 'src/shop.ts' }]
    const known = changeIn(section(BASE, READ, CHECKED, PRICED) + section(other, NOW, THEIRS))
    const push = section(READ, { ...NOW, name }, UNCHECKED)
    expect(narrowDelta(push, section(BASE, { ...NOW, name }, PRICED_ALONE), known)).toBe(push)
  })

  test.each([FILE, 'constructor', '__proto__'])('may be all that it did in %s', (name) => {
    const known = changeIn(section({ ...BASE, name }, READ, CHECKED))
    const back = section({ ...READ, name }, BASE, UNCHECKED)
    expect(narrowDelta(back, '', known)).toBe(back)
    expect(narrowDelta(section({ ...READ, name }, NOW, THEIRS), '', known)).toBe('')
    expect(narrowDelta(back, '')).toBe('')
  })

  test('may be a name that it gave a file, or that it deleted one', () => {
    const [old, name] = [{ name: 'src/old.ts' }, 'src/new.ts']
    const known = changeIn(section({ ...BASE, ...old }, { ...READ, name }, CHECKED))
    const back = section({ ...READ, name }, { ...BASE, ...old }, THEIRS)
    expect(narrowDelta(back, '', known)).toBe(back)
    const gone = `diff --git a/${FILE} b/${FILE}\ndeleted file mode 100644\nindex 1a2b3c4d..00000000\n--- a/${FILE}\n+++ /dev/null\n@@ -1 +0,0 @@\n-use(onlyAdmins)\n`
    const there = `diff --git a/${FILE} b/${FILE}\nnew file mode 100644\nindex 00000000..1a2b3c4d\n--- /dev/null\n+++ b/${FILE}\n@@ -0,0 +1 @@\n+use(onlyAdmins)\n`
    expect(narrowDelta(there, '', changeIn(gone))).toBe(there)
  })
})

test('a file with a hundred thousand changed places holds nobody up', () => {
  const places = Array.from({ length: 100_000 }, (_, at) => 10 * at + 5)
  const [mine, theirs] = [0, 5].map((off) =>
    places.map((at) => `@@ -${at + off},1 +${at + off},1 @@\n-${at}\n+${at + 1}\n`),
  )
  const known = changeIn(section(BASE, READ, ...(mine ?? [])))
  const began = performance.now()
  expect(narrowDelta(section(READ, NOW, ...(theirs ?? [])), '', known)).toBe('')
  expect(performance.now() - began).toBeLessThan(5_000)
})

test('a name or a mode that the base branch gives is not the author’s for that', () => {
  const now = section(BASE, READ, CHECKED, PRICED)
  const mode = `diff --git a/${FILE} b/${FILE}\nold mode 100644\nnew mode 100755\n`
  expect(narrowDelta(mode, now, read)).toBe('')
  const name = 'src/shop.ts'
  const moved = `diff --git a/${FILE} b/${name}\nsimilarity index 100%\nrename from ${FILE}\nrename to ${name}\n`
  expect(narrowDelta(moved, now.replaceAll(FILE, name), read)).toBe('')
})
