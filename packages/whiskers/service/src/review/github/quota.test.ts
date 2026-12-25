import { describe, expect, test } from 'bun:test'
import { isTransient } from '../retry'
import { isQuotaSpent, noteQuota, pausedUntil } from './quota'

const NOW = Date.parse('2026-12-24T10:20:00Z')
const TOP_OF_THE_HOUR = Date.parse('2026-12-24T11:00:00Z')
const left = (remaining: number, resource = 'core') => ({
  'x-ratelimit-limit': '5000',
  'x-ratelimit-remaining': String(remaining),
  'x-ratelimit-reset': String(TOP_OF_THE_HOUR / 1_000),
  'x-ratelimit-resource': resource,
})

describe('what can wait', () => {
  test('goes on while an account has plenty of its hour left, or has not been heard of', () => {
    expect(pausedUntil('nobody-yet', NOW)).toBeNull()
    noteQuota('plenty', left(1_000))
    expect(pausedUntil('plenty', NOW)).toBeNull()
  })

  test('waits for the next hour once a fifth is left, on the whole account and no other', () => {
    noteQuota('Busy', left(999))
    expect(pausedUntil('busy', NOW)).toEqual(new Date(TOP_OF_THE_HOUR))
    expect(pausedUntil('plenty', NOW)).toBeNull()
    expect(pausedUntil('busy', TOP_OF_THE_HOUR)).toBeNull()
  })

  test('waits as well when only GraphQL is used up, which counts for itself', () => {
    noteQuota('talkative', left(4_000))
    noteQuota('talkative', left(10, 'graphql'))
    noteQuota('talkative', left(3_999))
    expect(pausedUntil('talkative', NOW)).toEqual(new Date(TOP_OF_THE_HOUR))
  })

  test('learns nothing from an answer without the numbers', () => {
    noteQuota('silent', undefined)
    noteQuota('silent', { etag: 'x' })
    expect(pausedUntil('silent', NOW)).toBeNull()
  })
})

describe('a refusal', () => {
  const refused = (status: number, headers: Record<string, string> = {}, message = '') => ({
    status,
    message,
    response: { headers },
  })

  test('with 403 is no answer when the quota is spent, and a no otherwise', () => {
    expect(isQuotaSpent(refused(403, { 'x-ratelimit-remaining': '0' }))).toBe(true)
    expect(isQuotaSpent(refused(403, { 'retry-after': '60' }))).toBe(true)
    expect(isQuotaSpent(refused(429))).toBe(true)
    expect(isQuotaSpent(refused(403, { 'x-ratelimit-remaining': '4000' }))).toBe(false)
    expect(isQuotaSpent(refused(403))).toBe(false)
    expect(isQuotaSpent(refused(404, { 'x-ratelimit-remaining': '0' }))).toBe(false)
  })

  test('is worth another attempt only when the quota is spent', () => {
    expect(isTransient(refused(403, { 'retry-after': '60' }))).toBe(true)
    expect(isTransient(refused(403))).toBe(false)
  })

  test.each([
    [403, 'You have exceeded a secondary rate limit. Please wait a few minutes.', true],
    [422, 'Validation Failed: {"code":"custom","message":"was submitted too quickly"}', true],
    [403, 'Resource not accessible by integration', false],
    [422, 'Unprocessable Entity: "Line could not be resolved"', false],
  ])('that no header explains is taken at its word: %i %s', (status, message, isForNow) => {
    expect(isTransient(refused(status, left(4_000), message))).toBe(isForNow)
  })
})
