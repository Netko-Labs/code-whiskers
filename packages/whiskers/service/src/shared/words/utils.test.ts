import { expect, test } from 'bun:test'
import { clip, plural } from './utils'

test('a count reads as people write it, and its noun follows', () => {
  const said = [0, 1, 2, 12_345].map((count) => plural(count, 'finding'))
  expect(said).toEqual(['0 findings', '1 finding', '2 findings', '12,345 findings'])
})

test('what is cut ends on a whole character, and within its room', () => {
  expect(clip('a cat', 5)).toBe('a cat')
  expect(clip('a cat sat', 5)).toBe('a ca…')
  expect(clip('cat 🐈 sat', 6)).toBe('cat …')
})
