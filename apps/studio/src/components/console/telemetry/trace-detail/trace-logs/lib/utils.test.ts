import { expect, test } from 'bun:test'
import { LOG_PAGE_SIZE, type WhiskersLog } from '@/integrations/whiskers'
import { linesCount, linesNote, offsetLabel, spanLinesOf } from './utils'

const written = (count: number, spanId: string): WhiskersLog[] =>
  Array.from({ length: count }, (_, id) => ({
    id,
    projectId: '7',
    service: 'web',
    level: 'INFO',
    message: `line ${id}`,
    attributes: {},
    traceId: 't1',
    spanId,
    environment: null,
    timestamp: new Date(id),
  }))

test('a line is placed by when it was written, even ahead of the trace', () => {
  expect(offsetLabel(120)).toBe('+120ms')
  expect(offsetLabel(-12)).toBe('-12ms')
  expect(offsetLabel(0)).toBe('+0ms')
})

test('the note is only there when lines are missing', () => {
  expect(linesNote(12, 12)).toBeUndefined()
  expect(linesNote(200, 200)).toBeUndefined()
  expect(linesNote(200, 1_240)).toBe('The last 200 of 1,240 lines')
  expect(linesNote(200, undefined)).toBe('The last 200 lines')
})

test('a span is only said to have written what the whole list can tell', () => {
  const some = [...written(3, 's1'), ...written(1, 's2')]
  expect(spanLinesOf(some, 's2', 4)?.length).toBe(1)
  expect(spanLinesOf(some, 's3', 4)).toEqual([])
  const page = written(LOG_PAGE_SIZE, 's1')
  expect(spanLinesOf(page, 's2', LOG_PAGE_SIZE)).toEqual([])
  expect(spanLinesOf(page, 's2', 1_240)).toBeUndefined()
  expect(spanLinesOf(page, 's2', undefined)).toBeUndefined()
})

test('a count is a lower bound until a total stands behind a full page', () => {
  expect(linesCount(12, undefined)).toBe('12')
  expect(linesCount(LOG_PAGE_SIZE, undefined)).toBe('200+')
  expect(linesCount(LOG_PAGE_SIZE, 1_240)).toBe('1,240')
  expect(linesCount(7, 5)).toBe('7')
})
