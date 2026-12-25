import { expect, test } from 'bun:test'
import { decidingOn, isListed } from './path-patterns'

const FILES = ['gen/a.ts', 'gen/kept/b.ts', 'gen/kept/c.snap', 'src/d.snap', 'src/e.ts']
const PATTERNS = ['gen/**', '!gen/kept/**', '*.snap', '!src/**', 'e.ts']

/** Every list these patterns make, in every order. */
const listsOf = (patterns: string[]): string[][] => [
  [],
  ...patterns.flatMap((first) =>
    listsOf(patterns.filter((other) => other !== first)).map((rest) => [first, ...rest]),
  ),
]

test('the part of a list that decides on some files takes in the same ones', () => {
  const takenIn = (list: string[]) => FILES.filter((file) => isListed(file, list))
  const lists = listsOf(PATTERNS)
  expect(lists).toHaveLength(326)
  for (const list of lists) expect(takenIn(decidingOn(FILES, list))).toEqual(takenIn(list))
  expect(decidingOn(FILES, ['*.md', '!gen/**', 'e.ts'])).toEqual(['e.ts'])
})

test.each([
  ['src/routes/[id].tsx', 'src/routes/[id].tsx'],
  ['app/[[...slug]]/', 'app/[[...slug]]/page.tsx'],
  ['{{cookiecutter.name}}/**', '{{cookiecutter.name}}/setup.py'],
  ['[token].ts', 'src/auth/[token].ts'],
  ['*.py[cod]', 'lib/a.pyc'],
  ['*.{ts,tsx}', 'src/a.tsx'],
  ['app/(shop)/$id.tsx', 'app/(shop)/$id.tsx'],
  ['my files/a b.csv', 'my files/a b.csv'],
])('%s takes %s in, and ! takes it out again', (pattern, file) => {
  expect(isListed(file, [pattern])).toBe(true)
  expect(isListed(file, ['**', `!${pattern}`])).toBe(false)
})

test('no pattern takes in more than it says', () => {
  for (const pattern of ['!', '/', '//', './a.ts', 'src', '/src', 'SRC/**', 'src/*/', '/a.ts']) {
    expect([pattern, isListed('src/a.ts', [pattern]) ?? false]).toEqual([pattern, false])
  }
})
