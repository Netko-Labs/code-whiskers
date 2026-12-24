import { expect, test } from 'bun:test'
import { formatAge, formatAgo } from './utils'

const NOW = new Date('2026-10-06T12:00:00Z')
const secondsAgo = (seconds: number) => new Date(NOW.getTime() - seconds * 1_000)

test('an age in a sentence never reads "0s ago"', () => {
  expect(formatAge(secondsAgo(0), NOW)).toBe('0s')
  expect(formatAgo(secondsAgo(0), NOW)).toBe('just now')
  expect(formatAgo(secondsAgo(9), NOW)).toBe('just now')
  expect(formatAgo(secondsAgo(40), NOW)).toBe('40s ago')
  expect(formatAgo(secondsAgo(4 * 60).toISOString(), NOW)).toBe('4m ago')
})

test('a clock a little behind the server reads as now, not as a negative age', () => {
  expect(formatAgo(secondsAgo(-5), NOW)).toBe('just now')
})
