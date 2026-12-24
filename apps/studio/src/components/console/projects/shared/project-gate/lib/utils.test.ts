import { expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { isGone } from './utils'

test('a worker that does not answer never makes a project look deleted', () => {
  expect(isGone(new ResponseError('no such project', 404))).toBe(true)
  expect(isGone(new ResponseError('whiskers responded 502', 502))).toBe(false)
  expect(isGone(new TypeError('Failed to fetch'))).toBe(false)
  expect(isGone(null)).toBe(false)
})
