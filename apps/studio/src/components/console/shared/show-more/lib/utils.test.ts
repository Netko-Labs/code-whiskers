import { expect, test } from 'bun:test'
import { firstShown } from './utils'

test('a list is cut at its limit, but never for the sake of one more line', () => {
  expect(firstShown(4, 6)).toBe(4)
  expect(firstShown(6, 6)).toBe(6)
  expect(firstShown(7, 6)).toBe(7)
  expect(firstShown(8, 6)).toBe(6)
})
