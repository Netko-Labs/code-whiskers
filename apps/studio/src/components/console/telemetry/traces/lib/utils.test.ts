import { describe, expect, test } from 'bun:test'
import type { WhiskersTrace, WhiskersTraceStats } from '@/integrations/whiskers'
import {
  describePoints,
  durationMark,
  durationScale,
  failuresPlace,
  failuresText,
  isTraceSearchFiltered,
  minDurationOptions,
  nextTraceSearch,
  parseTraceSearch,
  suggestTraceViewName,
  tracesNote,
  uniqueTraces,
} from './utils'

const trace = (traceId: string, durationMs = 10): WhiskersTrace => ({
  traceId,
  rootName: 'GET /',
  rootService: 'api',
  startedAt: new Date(0),
  durationMs,
  spans: 1,
  errors: 0,
})

const point = (count: number, errors: number, p50Ms: number | null, p95Ms: number | null) => ({
  start: new Date(0),
  count,
  errors,
  p50Ms,
  p95Ms,
})

const stats = (patch: Partial<WhiskersTraceStats>): WhiskersTraceStats => ({
  from: new Date(0),
  to: new Date(1_000),
  stepMs: 500,
  count: 0,
  errors: 0,
  p50Ms: null,
  p95Ms: null,
  slowestMs: null,
  points: [],
  ...patch,
})

describe('parseTraceSearch', () => {
  test('legacy tabs map to filters; junk is dropped', () => {
    expect(parseTraceSearch({ tab: 1 })).toEqual({ errors: true })
    expect(parseTraceSearch({ tab: 2, minMs: 'abc' })).toEqual({ sort: 'slowest' })
    expect(parseTraceSearch({ q: ' checkout ', minMs: 500, range: '6h' })).toEqual({
      q: 'checkout',
      minMs: 500,
      range: '6h',
    })
  })

  test('nothing refused shows through when the router lays the answer over what was typed', () => {
    const typed: Record<string, unknown> = {
      q: {},
      service: {},
      environment: [],
      errors: {},
      minMs: 'abc',
      sort: {},
    }
    expect({ ...typed, ...parseTraceSearch(typed) }).toEqual({})
  })

  test('the filter an old link stood for can be taken away again', () => {
    expect(nextTraceSearch({ tab: 1, q: 'pay' }, { errors: false })).toEqual({ q: 'pay' })
    expect(nextTraceSearch({ tab: 2 }, { service: 'api' })).toEqual({
      sort: 'slowest',
      service: 'api',
    })
  })

  test('what the rest of the console keeps in the URL outlives a change of filters', () => {
    const next: object = nextTraceSearch({ saved: 'v1', errors: true }, { errors: false })
    expect(next).toEqual({ saved: 'v1' })
  })

  test('an environment is a filter, and a range or an order is not', () => {
    expect(isTraceSearchFiltered(parseTraceSearch({ environment: 'staging' }))).toBe(true)
    expect(isTraceSearchFiltered(parseTraceSearch({ range: '7d', sort: 'slowest' }))).toBe(false)
  })
})

describe('the shared duration scale', () => {
  test('comes from the whole window, not from the page of traces on screen', () => {
    const window = stats({ p95Ms: 190, slowestMs: 10_000 })
    expect(durationScale(window, [trace('a', 20)])).toEqual({ fullMs: 380, p95Ms: 190 })
    expect(durationScale(stats({ p95Ms: 190, slowestMs: 200 }), []).fullMs).toBe(200)
  })

  test('without totals the traces at hand set it, and no p95 is claimed', () => {
    expect(durationScale(undefined, [trace('a', 20), trace('b', 80)])).toEqual({
      fullMs: 80,
      p95Ms: null,
    })
  })

  test('one that hung does not flatten the others while the totals are missing either', () => {
    const usual = Array.from({ length: 40 }, (_, index) => trace(String(index), 100))
    expect(durationScale(undefined, [...usual, trace('hung', 20_000)])).toEqual({
      fullMs: 200,
      p95Ms: null,
    })
  })

  test('a bar that does not fit is cut, and says so', () => {
    const scale = { fullMs: 400, p95Ms: 200 }
    expect(durationMark(100, scale)).toEqual({ percent: 25, isCut: false })
    expect(durationMark(400, scale)).toEqual({ percent: 100, isCut: false })
    expect(durationMark(9_000, scale)).toEqual({ percent: 100, isCut: true })
  })
})

describe('what the page says', () => {
  test('a column names its percentiles, a selection only what can be added up', () => {
    const points = [point(3, 1, 20, 90), point(2, 0, 30, 40), point(0, 0, null, null)]
    expect(describePoints(points, { start: 0, end: 0 })).toBe(
      '3 traces, 1 failed, p50 20ms, p95 90ms',
    )
    expect(describePoints(points, { start: 0, end: 1 })).toBe('5 traces, 1 failed')
    expect(describePoints(points, { start: 2, end: 2 })).toBe('no traces')
  })

  test('failures are said of the place they were counted in', () => {
    expect(failuresText({ count: 160, errors: 0 })).toBe('None failed')
    expect(failuresText({ count: 160, errors: 16 })).toBe('16 failed, 10%')
    expect(failuresPlace({ q: 'pay', errors: true })).toBeNull()
    expect(failuresPlace({ environment: 'staging' })).toBe('in this environment')
    expect(failuresPlace({ service: 'tax', environment: 'staging' })).toBe('in this service')
  })

  test('the footer follows the order, and never calls a part the whole', () => {
    expect(tracesNote(100, 160, undefined)).toBe('100 of 160 traces, newest first')
    expect(tracesNote(100, 160, 'slowest')).toBe('The 100 slowest of 160 traces')
    expect(tracesNote(160, 160, 'slowest')).toBe('160 traces, slowest first')
    expect(tracesNote(1, undefined, undefined)).toBe('1 trace, newest first')
  })

  test('a duration from a link is offered beside the usual ones', () => {
    expect(minDurationOptions(750).map((option) => option.value)).toEqual([
      '100',
      '500',
      '750',
      '1000',
      '5000',
    ])
  })
})

test('a view starts with our word as a sentence does, and with a service as it is written', () => {
  expect(suggestTraceViewName({ errors: true, minMs: 1000 })).toMatch(/^Failed · over /)
  expect(suggestTraceViewName({ service: 'checkout-api', errors: true })).toBe(
    'checkout-api · failed',
  )
  expect(suggestTraceViewName({})).toBe('All traces')
})

test('a trace that is on two pages is listed once', () => {
  const pages = [
    [trace('a'), trace('b')],
    [trace('b'), trace('c')],
  ]
  expect(uniqueTraces(pages).map((one) => one.traceId)).toEqual(['a', 'b', 'c'])
})
