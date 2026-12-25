import { describe, expect, test } from 'bun:test'
import { selectChanges } from './select'
import type { ShownChanges } from './types'

const section = (path: string, lines = 1, text = 'added') =>
  `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1,0 +1,${lines} @@\n${`+${text}\n`.repeat(lines)}`

const about = (text: string, files: string[] = [], unreviewed: string[] = []) => ({
  text,
  files,
  unreviewed,
})

/** The files whose changes the text holds, in its order. */
const shownIn = ({ text }: ShownChanges) =>
  [...text.matchAll(/^diff --git a\/(\S+)/gm)].map(([, path]) => path)

const SMALL = section('src/a.ts') + section('src/cart.ts', 3)
const MAX_CHARS = 3_000
/** Ten files of 600 characters and more. */
const LARGE = Array.from({ length: 10 }, (_, at) => section(`src/part-${at}.ts`, 80)).join('')

describe('a pull request that fits', () => {
  test('is listed and shown whole, and there is nothing to say about it', () => {
    expect(selectChanges(SMALL, about('is this safe?'))).toEqual({
      text: `Changed files, shown below (2):\n- src/a.ts (+1 −0)\n- src/cart.ts (+3 −0)\n\nPull request diff:\n${SMALL}`,
      note: '',
      leftOut: [],
    })
  })

  test('without a single change is a list of nothing', () => {
    expect(selectChanges('', about('what is this?')).note).toBe('')
  })
})

describe('a pull request that does not fit', () => {
  test('never passes the limit, and lists the files that are missing', () => {
    const shown = selectChanges(LARGE, about('is this safe?'), MAX_CHARS)
    expect(shown.text.length).toBeLessThan(MAX_CHARS + 200)
    expect(shown.leftOut.length).toBeGreaterThan(0)
    for (const path of shown.leftOut) expect(shown.text).toContain(`- ${path} (+80 −0)`)
    expect(shown.text).toMatch(/Changed files, not shown \(\d\):/)
  })

  test.each([
    ['its path', 'what does src/part-8.ts do?'],
    ['its name', 'why is `part-8.ts` here?'],
    ['its name and a line', 'see (part-8.ts:12).'],
    ['its path and a line, as GitHub writes them', 'see src/part-8.ts#L12'],
    ['a link to it', 'why https://github.com/acme/shop/blob/0a1b2c/src/part-8.ts#L10-L12 ?'],
    ['its name, typed on a phone', 'is part-8.ts’s total right?'],
  ])('shows the file named by %s first', (_, question) => {
    const shown = selectChanges(LARGE, about(question), MAX_CHARS)
    expect(shownIn(shown)[0]).toBe('src/part-8.ts')
    expect(shown.leftOut).not.toContain('src/part-8.ts')
  })

  test('shows a file somebody pointed at first', () => {
    const shown = selectChanges(LARGE, about('fix', ['src/part-9.ts']), MAX_CHARS)
    expect(shownIn(shown)[0]).toBe('src/part-9.ts')
  })

  test('then the files that are about the question, by their path or by their lines', () => {
    const diff = [
      LARGE,
      section('src/roles.ts', 20, 'grant the permission'),
      section('src/permissions/check.ts', 20),
    ].join('')
    const shown = selectChanges(diff, about('Does anything here touch permissions?'), MAX_CHARS)
    expect(shownIn(shown).slice(0, 2)).toEqual(['src/permissions/check.ts', 'src/roles.ts'])
  })

  test('and whom the question is put to says nothing of a file', () => {
    const importing = "import { Card } from '@code-whiskers/ui'"
    const others = Array.from({ length: 5 }, (_, at) => section(`src/${at}.ts`, 20, importing))
    const diff = [...others, section('src/client.ts', 20, 'await retry()')].join('')
    const shown = selectChanges(diff, about('@code-whiskers does the retry end?'), MAX_CHARS)
    expect(shownIn(shown)[0]).toBe('src/client.ts')
  })

  test('uses the room a long file cannot take for the shorter ones after it', () => {
    const diff = section('src/long.ts', 1_000) + SMALL
    const shown = selectChanges(diff, about('is this safe?'), MAX_CHARS)
    expect(shownIn(shown)).toEqual(['src/a.ts', 'src/cart.ts', 'src/long.ts'])
    expect(shown.text).toContain('Changed files, only a part shown below (1):\n- src/long.ts')
    expect(shown.note).toBe('Read 2 of 3 changed files. Only in part: `src/long.ts`.')
  })

  test('shares its room between long files that were named', () => {
    const long = section('src/one.ts', 2_000) + section('src/two.ts', 2_000)
    const shown = selectChanges(SMALL + long, about('compare one.ts and two.ts'), 8_000)
    expect(shownIn(shown)).toEqual(['src/one.ts', 'src/two.ts'])
    expect(shown.text).toContain('Changed files, only a part shown below (2):')
    expect(shown.leftOut).toEqual(['src/one.ts', 'src/two.ts', 'src/a.ts', 'src/cart.ts'])
  })

  test('names what it left out, code first, folded away when it is much', () => {
    const { note } = selectChanges(section('bun.lock') + LARGE, about('is this safe?'), MAX_CHARS)
    expect(note).toStartWith(
      '<details><summary>Read 4 of 11 changed files. Name a file to have it read first.</summary>',
    )
    expect(note).toContain('Not read: `src/part-4.ts`')
    expect(note).toContain('`src/part-9.ts`, `bun.lock`.')
  })

  test('with thousands of files keeps room for their changes', () => {
    const paths = Array.from({ length: 3_000 }, (_, at) => `packages/some/folder/file-${at}.ts`)
    const diff = paths.map((path) => section(path)).join('')
    const shown = selectChanges(diff, about('file-2999.ts?'), 12_000)
    expect(shown.text.length).toBeLessThan(12_200)
    expect(shownIn(shown).length).toBeGreaterThan(40)
    expect(shownIn(shown)[0]).toBe('packages/some/folder/file-2999.ts')
    expect(shown.text).toMatch(/\d{4} of these are not listed by name\./)
  })
})

describe('files a review skips', () => {
  const Lock = section('bun.lock', 400)

  test('take no room, and the answer says that they were not read', () => {
    const shown = selectChanges(Lock + SMALL, about('does this lock the table?'), 4_000)
    expect(shownIn(shown)).toEqual(['src/a.ts', 'src/cart.ts'])
    expect(shown.note).toBe(
      'Read 2 of 3 changed files. Not read: `bun.lock`. Name a file to have it read first.',
    )
  })

  test('are read when somebody names one', () => {
    const shown = selectChanges(SMALL + Lock, about('why did bun.lock change?'))
    expect(shownIn(shown)[0]).toBe('bun.lock')
    expect(shown.note).toBe('')
  })
})

test('a file GitHub sends no lines for is not taken for read, and naming it is no help', () => {
  const unsent =
    'diff --git a/src/huge.ts b/src/huge.ts\n[modified; 900 changed lines, but GitHub sends no patch for them.]\n'
  const shown = selectChanges(unsent + SMALL, about('what does huge.ts do?'))
  expect(shown.note).toBe('Read 2 of 3 changed files. Not read: `src/huge.ts`.')
})

test('what is gone comes after what is there', () => {
  const gone =
    'diff --git a/src/old.ts b/src/old.ts\ndeleted file mode 100644\n--- a/src/old.ts\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-gone\n'
  const shown = selectChanges(gone + SMALL, about('is this safe?'))
  expect(shownIn(shown)).toEqual(['src/a.ts', 'src/cart.ts', 'src/old.ts'])
  expect(shown.text).toContain('- src/old.ts (deleted)')
})
