import { describe, expect, test } from 'bun:test'
import { describeError, framesOf } from '../src/describe-error'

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

describe('where an error was thrown', () => {
  test('is said without its message, so without the values of a query', () => {
    const elsewhere = 'TypeError: s3cret\n    at load (their-app.js:1:1)'
    for (const error of [
      new TypeError('x is not a function'),
      new Error(''),
      new Error(`Failed query: insert into "event" values ($1)\nparams: ${elsewhere}`),
    ]) {
      const frames = framesOf(error)
      expect(frames).toMatch(/^\s+at .*describe-error\.test\.ts:\d+/)
      expect(frames).not.toContain('s3cret')
      expect(frames).not.toContain('their-app.js')
      expect(frames).not.toContain('Error')
    }
  })

  test('is not said where that message can no longer be told apart, or of anything else', () => {
    const renamed = new Error('params: s3cret')
    expect(renamed.stack).toContain('s3cret')
    renamed.message = 'not stored'
    expect(framesOf(renamed)).toBeUndefined()
    expect(framesOf('text')).toBeUndefined()
    expect(framesOf(undefined)).toBeUndefined()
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
