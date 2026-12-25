import { describe, expect, test } from 'bun:test'
import { describeError } from '../src/describe-error'

const REASON = new Error('Failed to connect')
/** The way drizzle words it. */
const FAILED = new Error(
  'Failed query: select "id" from "session" where "token" = $1\nparams: s3cret,\na',
  { cause: REASON },
)

describe('a failed query in the log', () => {
  test('names the query and why it failed, never the values', () => {
    expect(describeError(FAILED)).toBe(
      'Error: Failed query: select "id" from "session" where "token" = $1; cause: Failed to connect',
    )
  })

  test('is as quiet about them as the cause of another error', () => {
    expect(describeError(new TypeError('no session', { cause: FAILED }))).toBe(
      'TypeError: no session; cause: Failed query: select "id" from "session" where "token" = $1; cause: Failed to connect',
    )
  })

  test.each([
    ['its message', FAILED.message],
    ['the error as text', String(FAILED)],
    ['the message inside another', `not stored: ${FAILED.message}`],
  ])('keeps the values out of %s', (_, text) => {
    const said = describeError(text)
    expect(said).toContain('where "token" = $1')
    expect(said).not.toContain('s3cret')
  })
})

test('errors that name each other as their cause still end', () => {
  const one = new Error('one')
  one.cause = new Error('two', { cause: one })
  expect(describeError(one)).toStartWith('Error: one; cause: two; cause: one')
})

test('anything else is logged as it is', () => {
  expect(describeError('GitHub said no\nparams: 3')).toBe('GitHub said no\nparams: 3')
  expect(describeError(new TypeError('x is not a function'))).toBe('TypeError: x is not a function')
  expect(describeError({ code: 3 })).toEqual({ code: 3 })
  expect(describeError(undefined)).toBeUndefined()
})
