import { expect, test } from 'bun:test'
import { initialsOf } from './utils'

test('initials are whole characters, as many as the size has room for', () => {
  expect(initialsOf('  mina  okafor ', 2)).toBe('MO')
  expect(initialsOf('Mina Okafor', 1)).toBe('M')
  expect(initialsOf('👩‍👩‍👧‍👦 Family', 2)).toBe('👩F')
})
