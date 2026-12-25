import { expect, test } from 'bun:test'
import { asCode, clip, listed, plural } from './utils'

test('a count reads as people write it, and its noun follows', () => {
  const said = [0, 1, 2, 12_345].map((count) => plural(count, 'finding'))
  expect(said).toEqual(['0 findings', '1 finding', '2 findings', '12,345 findings'])
})

test('of many names the first are said, and how many more there are', () => {
  expect(listed(['a', 'b'], 2)).toBe('a, b')
  expect(listed(['a', 'b', 'c', 'd'], 2)).toBe('a, b and 2 more')
})

test('a name is code from its first character to its last', () => {
  expect(asCode('src/cart.ts')).toBe('`src/cart.ts`')
  expect(asCode('src/a`@param`.ts')).toBe('`src/a@param.ts`')
  expect(asCode('src/a\n\n@param.ts')).toBe('`src/a@param.ts`')
})

test('what is cut ends on a whole character, and within its room', () => {
  expect(clip('a cat', 5)).toBe('a cat')
  expect(clip('a cat sat', 5)).toBe('a ca…')
  expect(clip('cat 🐈 sat', 6)).toBe('cat …')
})
