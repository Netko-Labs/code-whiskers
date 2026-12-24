import { expect, test } from 'bun:test'
import { formatDateTime, formatMessageTime, formatTimeOfDay } from './utils'

const AFTER_MIDNIGHT = new Date(2026, 11, 24, 0, 5, 9)

test('a moment is written out in English on a clock that runs to 24', () => {
  expect(formatDateTime(AFTER_MIDNIGHT)).toBe('Dec 24, 2026, 00:05:09')
  expect(formatMessageTime(AFTER_MIDNIGHT.toISOString())).toBe('00:05')
  expect(formatTimeOfDay(AFTER_MIDNIGHT)).toBe('00:05:09')
})
