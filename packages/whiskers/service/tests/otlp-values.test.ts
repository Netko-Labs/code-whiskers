import { expect, test } from 'bun:test'
import {
  attributesOf,
  durationMsOf,
  fromNanos,
  logLevelOf,
  severityOf,
  spanKindOf,
  statusOf,
} from '../src/telemetry'
import { MAX_CLOCK_LEAD_MS } from '../src/telemetry/constants'

test('severity numbers map to levels, text is the fallback', () => {
  expect(logLevelOf(9, undefined)).toBe('INFO')
  expect(logLevelOf(13, undefined)).toBe('WARN')
  expect(logLevelOf(undefined, 'warning')).toBe('WARN')
  expect(logLevelOf(undefined, undefined)).toBe('INFO')
})

test('a word without a number counts as the level it means, any other stays as sent', () => {
  const levels = ['critical', 'Err', 'emerg', 'NOTICE', 'verbose', ' audit '].map((word) =>
    logLevelOf(undefined, word),
  )
  expect(levels).toEqual(['FATAL', 'ERROR', 'FATAL', 'INFO', 'DEBUG', 'AUDIT'])
  expect(logLevelOf(9, 'critical')).toBe('INFO')
})

test('enums arrive as numbers or as names', () => {
  expect(statusOf(2)).toBe('error')
  expect(statusOf('STATUS_CODE_OK')).toBe('ok')
  expect(statusOf(undefined)).toBe('unset')
  expect([2, 'SPAN_KIND_SERVER', 'SPAN_KIND_CONSUMER', 'nope', undefined].map(spanKindOf)).toEqual([
    2, 2, 5, 0, 0,
  ])
  expect([17, 'SEVERITY_NUMBER_ERROR', 'SEVERITY_NUMBER_WARN3', undefined].map(severityOf)).toEqual(
    [17, 17, 15, 0],
  )
})

test('a span shorter than a millisecond keeps its duration', () => {
  expect(durationMsOf('1790000000000900000', '1790000000001300000')).toBe(0.4)
  expect(durationMsOf('1790000000000900000', undefined)).toBe(0)
  expect(durationMsOf('1790000000000900000', '1790000000000100000')).toBe(0)
})

test('a span nobody can have waited for has no duration: Postgres could not add it up', () => {
  expect(durationMsOf('1790000000000000000', '9'.repeat(28))).toBe(0)
  expect(durationMsOf('1', '1790000000000000000')).toBe(0)
  const twoDays = 2 * 24 * 60 * 60 * 1000
  expect(durationMsOf('1790000000000000000', `${1_790_000_000_000 + twoDays}000000`)).toBe(twoDays)
})

test('a number no list has is unspecified: its column would refuse the whole batch', () => {
  expect([1e12, 9.5, -4, 25].map(severityOf)).toEqual([0, 0, 0, 0])
  expect([9e12, 2.5, -1, 6].map(spanKindOf)).toEqual([0, 0, 0, 0])
})

test('an id longer than a number holds keeps every digit', () => {
  const idOf = (intValue: string | number) =>
    attributesOf([{ key: 'user.id', value: { intValue } }])['user.id']
  expect(idOf('1234567890123456789')).toBe('1234567890123456789')
  expect(['42', 42, '-7'].map(idOf)).toEqual([42, 42, -7])
})

test('a time that is missing, zero, unreadable or far ahead is no time', () => {
  const now = new Date(1_790_000_000_000)
  const at = (ms: number) => fromNanos(`${ms}000000`, now)
  expect(at(now.getTime() - 5)?.getTime()).toBe(now.getTime() - 5)
  expect(at(now.getTime() + MAX_CLOCK_LEAD_MS)).not.toBeNull()
  expect(at(now.getTime() + MAX_CLOCK_LEAD_MS + 1)).toBeNull()
  for (const nanos of [undefined, '0', '-5', 'yesterday', '9'.repeat(40)])
    expect(fromNanos(nanos, now)).toBeNull()
})
