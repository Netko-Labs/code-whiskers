import { describe, expect, test } from 'bun:test'
import { isNoAnswer, isNotFound, isReportableQueryError, ResponseError } from './utils'

describe('isReportableQueryError', () => {
  test('errors the server answered are left to the server', () => {
    expect(isReportableQueryError(new ResponseError('That no longer exists', 404))).toBe(false)
    expect(isReportableQueryError(new ResponseError('Request failed (500)', 500))).toBe(false)
  })

  test('failures that never reached the server are reported', () => {
    expect(isReportableQueryError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isReportableQueryError(new Error('render bug'))).toBe(true)
  })
})

test('only an answer says that a thing is gone: a worker that is down says nothing about it', () => {
  expect(isNotFound(new ResponseError('no such project', 404))).toBe(true)
  expect(isNotFound(new ResponseError('invalid uuid', 422))).toBe(true)
  expect(isNotFound(new ResponseError('whiskers responded 502', 502))).toBe(false)
  expect(isNotFound(new TypeError('Failed to fetch'))).toBe(false)
  expect(isNotFound(null)).toBe(false)
})

test('a refusal is an answer, a server that broke and a cut line are none', () => {
  expect(isNoAnswer(new ResponseError('whiskers responded 502', 502))).toBe(true)
  expect(isNoAnswer(new TypeError('Failed to fetch'))).toBe(true)
  expect(isNoAnswer(new ResponseError('no such project', 404))).toBe(false)
  expect(isNoAnswer(null)).toBe(false)
})
