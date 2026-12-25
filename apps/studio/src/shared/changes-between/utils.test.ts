import { expect, test } from 'bun:test'
import { changesBetween } from '.'

type Fields = { limit: number | null; paths: string[] }

test('only what is not as it was, and the order of a list says nothing', () => {
  const before: Fields = { limit: null, paths: ['a', 'b'] }
  const after: Fields = { limit: 5, paths: ['b', 'a'] }
  expect(changesBetween(before, after)).toEqual({ limit: 5 })
  expect(changesBetween(after, before)).toEqual({ limit: null })
})
