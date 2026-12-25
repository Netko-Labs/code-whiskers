import { expect, test } from 'bun:test'
import {
  formatDateTime,
  formatDay,
  formatFullDay,
  formatMessageTime,
  formatTimeOfDay,
  formatWeekday,
} from './utils'

const AFTER_MIDNIGHT = new Date(2026, 11, 24, 0, 5, 9)

test('a moment is written out in English on a clock that runs to 24', () => {
  expect(formatDateTime(AFTER_MIDNIGHT)).toBe('Dec 24, 2026, 00:05:09')
  expect(formatMessageTime(AFTER_MIDNIGHT.toISOString())).toBe('00:05')
  expect(formatTimeOfDay(AFTER_MIDNIGHT)).toBe('00:05:09')
})

test('a day is named on the reader’s calendar, or on the worker’s where it counted by it', () => {
  expect(formatDay(AFTER_MIDNIGHT)).toBe('Dec 24')
  expect(formatWeekday(AFTER_MIDNIGHT)).toBe('Thu')
  expect(formatFullDay(AFTER_MIDNIGHT)).toBe('Thu, Dec 24')

  const counted = new Date('2026-12-24T00:00:00Z')
  expect(formatDay(counted, 'UTC')).toBe('Dec 24')
  expect(formatDay(counted, 'America/New_York')).toBe('Dec 23')
  expect(formatFullDay(counted, 'UTC')).toBe('Thu, Dec 24')
  expect(formatFullDay(counted, 'America/New_York')).toBe('Wed, Dec 23')
})
