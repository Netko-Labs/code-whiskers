import { expect, test } from 'bun:test'
import { failedReviewOf, isAlerting } from './utils'

test('a failure counts while it is the last word, whatever was replaced since', () => {
  const failed = { id: 'b', status: 'failed' } as const
  const replaced = { id: 'c', status: 'superseded' } as const
  expect(failedReviewOf([replaced, failed])).toBe(failed)
  expect(failedReviewOf([{ id: 'c', status: 'completed' } as const, failed])).toBeUndefined()
  expect(failedReviewOf([])).toBeUndefined()
  expect(failedReviewOf(undefined)).toBeUndefined()
})

test('an alert rule counts once it would reach someone, not once it exists', () => {
  expect(isAlerting({ state: 'muted', destinationCount: 1 })).toBe(false)
  expect(isAlerting({ state: 'waiting', destinationCount: undefined })).toBe(false)
  expect(isAlerting({ state: 'armed', destinationCount: 0 })).toBe(false)
  expect(isAlerting({ state: 'armed', destinationCount: 1 })).toBe(true)
  expect(isAlerting({ state: 'firing', destinationCount: 1 })).toBe(true)
})
