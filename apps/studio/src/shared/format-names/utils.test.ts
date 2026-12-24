import { expect, test } from 'bun:test'
import { formatNames } from '.'

test('stays one short phrase however many there are, and never says "1 more" for a name', () => {
  expect(formatNames(['acme'])).toBe('acme')
  expect(formatNames(['acme', 'beta'])).toBe('acme and beta')
  expect(formatNames(['acme', 'beta', 'gamma'])).toBe('acme, beta, and gamma')
  expect(formatNames(['acme', 'beta', 'gamma', 'delta'])).toBe('acme, beta, and 2 more')
  expect(formatNames(Array.from({ length: 1_202 }, () => 'x'))).toBe('x, x, and 1,200 more')
})
