import { expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { failureReason } from './utils'

test('a refusal keeps its own sentence, and it ends as one', () => {
  const refusal = 'the last enabled key cannot be deleted; add or enable another'
  expect(failureReason(new ResponseError(refusal, 409))).toBe(`${refusal}.`)
  expect(failureReason(new ResponseError('it already has it.', 409))).toBe('it already has it.')
})

test('a session that ended says so, not "unauthorized"', () => {
  const ended = 'your session ended. Sign in again.'
  expect(failureReason(new ResponseError('unauthorized', 401))).toBe(ended)
})

test('no answer never shows a route, a status or a browser error', () => {
  const failures = [
    new ResponseError('whiskers /projects responded 500', 500),
    new ResponseError('whiskers /projects responded 502', 502),
    new TypeError('Failed to fetch'),
  ]
  for (const failure of failures) {
    expect(failureReason(failure)).toBe('the server did not answer. Try again in a moment.')
  }
})
