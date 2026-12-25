import { describe, expect, test } from 'bun:test'
import type { WhiskersSpan } from '@/integrations/whiskers'
import type { SpanNode } from './types'
import {
  buildTrace,
  idleWithin,
  mergeIntervals,
  parseTraceDetailSearch,
  sizeNote,
  spanToExplain,
} from './utils'

const span = (
  spanId: string,
  parentSpanId: string | null,
  start: number,
  durationMs: number,
  patch: Partial<WhiskersSpan> = {},
): WhiskersSpan => ({
  spanId,
  parentSpanId,
  service: 'api',
  name: spanId,
  kind: 0,
  status: 'ok',
  startTime: new Date(1_000 + start),
  durationMs,
  environment: null,
  version: null,
  attributes: {},
  events: [],
  ...patch,
})

const outline = (nodes: SpanNode[]): unknown[] =>
  nodes.map((node) =>
    node.children.length ? [node.span.spanId, outline(node.children)] : node.span.spanId,
  )

test('a span that is no name of one does not reach the page', () => {
  expect(parseTraceDetailSearch({ span: ' b7ad ' })).toEqual({ span: 'b7ad' })
  const typed: Record<string, unknown> = { span: {} }
  expect({ ...typed, ...parseTraceDetailSearch(typed) }).toEqual({})
})

describe('sizeNote', () => {
  const ticks = (count: number) =>
    buildTrace(Array.from({ length: count }, (_, index) => span(`s${index}`, null, index, 1)))
  const note = (count: number, stored?: number) => {
    const trace = ticks(count)
    return trace && sizeNote(trace, stored)
  }

  test('counts the spans, and says when they are only the first of them', () => {
    expect(note(1)).toBe('1 span in 1 service')
    expect(note(2, 4)).toBe('2 spans in 1 service')
    expect(note(10_000)).toBe('The first 10,000 spans in 1 service')
    expect(note(10_000, 1_204_332)).toBe('The first 10,000 of 1,204,332 spans in 1 service')
  })

  test('a failure after the last of them was brought along, and is not one of the first', () => {
    const late = span('late', null, 60_000, 1, { status: 'error' })
    const firsts = Array.from({ length: 10_000 }, (_, index) => span(`s${index}`, null, index, 1))
    const trace = buildTrace([...firsts, late])
    expect(trace && sizeNote(trace, 10_050)).toBe(
      'The first 10,000 of 10,050 spans in 1 service, and 1 that failed later',
    )
  })

  test('what came after the last span read is not counted as time of the root', () => {
    const children = (count: number) =>
      Array.from({ length: count }, (_, index) => span(`s${index}`, 'root', index, 1))
    const own = (count: number) =>
      buildTrace([span('root', null, 0, 60_000), ...children(count)])?.root.ownMs
    expect([own(9_998), own(9_999)]).toEqual([50_002, 0])

    const late = span('late', 'root', 50_000, 1, { status: 'error' })
    const withFailure = [span('root', null, 0, 60_000), ...children(9_999), late]
    expect(buildTrace(withFailure)?.root.ownMs).toBe(0)
  })
})

describe('buildTrace', () => {
  test('children sit under their parent in the order they ran, orphans at the top', () => {
    const trace = buildTrace([
      span('db', 'handler', 30, 20, { service: 'postgres' }),
      span('root', null, 0, 100),
      span('handler', 'root', 10, 80),
      span('cache', 'handler', 15, 5, { service: 'redis' }),
      span('orphan', 'missing', 50, 10),
    ])
    expect(outline(trace?.roots ?? [])).toEqual([
      ['root', [['handler', ['cache', 'db']]]],
      'orphan',
    ])
    expect(trace).toMatchObject({ durationMs: 100, isCutOff: false })
    expect(trace?.services).toEqual(['api', 'redis', 'postgres'])
    expect(trace?.startedAt).toEqual(new Date(1_000))
  })

  test('the clock is finer than a millisecond when the worker says so', () => {
    const trace = buildTrace([
      span('root', null, 0, 0.9, { offsetMs: 0 }),
      span('late', 'root', 0, 0.2, { offsetMs: 0.5 }),
      span('early', 'root', 0, 0.2, { offsetMs: 0.1 }),
    ])
    expect(outline(trace?.roots ?? [])).toEqual([['root', ['early', 'late']]])
    expect(trace?.nodes.get('late')?.time).toEqual({ from: 0.5, to: 0.7 })
  })

  test('a span delivered twice counts once', () => {
    const trace = buildTrace([span('root', null, 0, 10), span('root', null, 0, 10)])
    expect(trace?.nodes.size).toBe(1)
    expect(trace?.roots).toHaveLength(1)
  })

  test('spans that name each other as parents are all still there', () => {
    const trace = buildTrace([span('a', 'b', 0, 10), span('b', 'a', 1, 5), span('c', 'c', 2, 1)])
    expect(outline(trace?.roots ?? [])).toEqual([['b', ['a']], 'c'])
  })

  test('a trace that begins under a span nobody sent says so', () => {
    expect(buildTrace([span('child', 'upstream', 0, 10)])).toMatchObject({ isCutOff: true })
  })

  test('no spans, no trace', () => {
    expect(buildTrace([])).toBeUndefined()
  })
})

describe('own time', () => {
  test('is what is left when no child runs; children side by side are counted once', () => {
    const trace = buildTrace([
      span('root', null, 0, 100),
      span('a', 'root', 10, 30),
      span('b', 'root', 20, 40),
      span('late', 'root', 90, 50),
    ])
    expect(trace?.root.own).toEqual([
      { from: 0, to: 10 },
      { from: 60, to: 90 },
    ])
    expect(trace?.root.ownMs).toBe(40)
    expect(trace?.nodes.get('a')?.ownMs).toBe(30)
  })

  test('nothing is left when the children cover it all', () => {
    expect(idleWithin({ from: 10, to: 20 }, [{ from: 0, to: 30 }])).toEqual([])
  })

  test('intervals closer than the gap become one', () => {
    const parts = [
      { from: 0, to: 1 },
      { from: 1.5, to: 2 },
      { from: 9, to: 10 },
    ]
    expect(mergeIntervals(parts, 1)).toEqual([
      { from: 0, to: 2 },
      { from: 9, to: 10 },
    ])
  })
})

describe('spanToExplain', () => {
  const failed = { status: 'error' } as const

  test('the failure at the bottom, not the ones that passed it on', () => {
    const trace = buildTrace([
      span('root', null, 0, 100, failed),
      span('handler', 'root', 10, 80, failed),
      span('cache', 'handler', 12, 2),
      span('charge', 'handler', 20, 60, failed),
    ])
    expect(trace && spanToExplain(trace).span.spanId).toBe('charge')
    expect(trace?.failed.map((node) => node.span.spanId)).toEqual(['root', 'handler', 'charge'])
  })

  test('a span knows about a failure further down even when it did not fail itself', () => {
    const trace = buildTrace([
      span('root', null, 0, 100),
      span('retry', 'root', 10, 10, failed),
      span('again', 'root', 30, 10),
    ])
    expect(trace?.root.hasFailure).toBe(true)
    expect(trace?.nodes.get('again')?.hasFailure).toBe(false)
  })

  test('the request itself when nothing failed', () => {
    const trace = buildTrace([span('orphan', 'gone', 0, 5), span('root', null, 1, 9)])
    expect(trace && spanToExplain(trace).span.spanId).toBe('root')
  })
})
