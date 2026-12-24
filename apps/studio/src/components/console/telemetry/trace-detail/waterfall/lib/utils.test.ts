import { describe, expect, test } from 'bun:test'
import type { WhiskersSpan } from '@/integrations/whiskers'
import { buildTrace, type SpanNode, type Trace } from '../../lib'
import type { WaterfallRow } from './types'
import {
  axisTicks,
  hides,
  markStyle,
  nextFailed,
  ownMarks,
  repeatMarks,
  rowsOf,
  spokenLine,
  tickLabel,
  ticksBeside,
  treeMove,
  withRow,
} from './utils'

const NONE: ReadonlySet<string> = new Set()

const span = (
  spanId: string,
  parentSpanId: string | null,
  start: number,
  patch: Partial<WhiskersSpan> = {},
): WhiskersSpan => ({
  spanId,
  parentSpanId,
  service: 'api',
  name: spanId,
  kind: 0,
  status: 'ok',
  startTime: new Date(1_000 + start),
  durationMs: 10,
  environment: null,
  version: null,
  attributes: {},
  events: [],
  ...patch,
})

function traceOf(...spans: WhiskersSpan[]): Trace {
  const trace = buildTrace(spans)
  if (!trace) throw new Error('no spans')
  return trace
}

function nodeOf(trace: Trace, spanId: string): SpanNode {
  const node = trace.nodes.get(spanId)
  if (!node) throw new Error(`no span ${spanId}`)
  return node
}

/** `name×count` for repeats, a dot per level, a minus where something is closed. */
const lines = (rows: WaterfallRow[]) =>
  rows.map((row) => {
    const name =
      row.kind === 'span' ? row.node.span.spanId : `${row.nodes[0]?.span.name}×${row.nodes.length}`
    return `${'.'.repeat(row.level)}${row.isOpen === false ? '-' : ''}${name}`
  })

const queries = (count: number, patch: Partial<WhiskersSpan> = {}) =>
  Array.from({ length: count }, (_, index) =>
    span(`q${index}`, 'handler', 10 + index, { name: 'SELECT price', ...patch }),
  )

describe('rowsOf', () => {
  test('a tree on screen, the service named where another one takes over', () => {
    const rows = rowsOf(
      traceOf(
        span('root', null, 0),
        span('handler', 'root', 1),
        span('db', 'handler', 2, { service: 'postgres' }),
      ),
      NONE,
    )
    expect(lines(rows)).toEqual(['.root', '..handler', '...db'])
    expect(rows.map((row) => row.kind === 'span' && row.isHandover)).toEqual([true, false, true])
  })

  test('the same call made over and over is one line where it was first made', () => {
    const trace = traceOf(
      span('root', null, 0),
      span('handler', 'root', 1),
      ...queries(6),
      span('render', 'handler', 12, { name: 'render' }),
    )
    const rows = rowsOf(trace, NONE)
    expect(lines(rows)).toEqual(['.root', '..handler', '...-SELECT price×6', '...render'])
    const group = rows[2] as WaterfallRow
    expect(lines(rowsOf(trace, withRow(NONE, group, true))).slice(2, 5)).toEqual([
      '...SELECT price×6',
      '....q0',
      '....q1',
    ])
  })

  test('a few of them, or a failed one, stay on their own', () => {
    const few = traceOf(span('handler', null, 0), ...queries(4))
    expect(rowsOf(few, NONE)).toHaveLength(5)
    const spans = queries(6)
    const failing = traceOf(
      span('handler', null, 0),
      ...spans.map((one, index) => (index === 2 ? { ...one, status: 'error' as const } : one)),
    )
    expect(lines(rowsOf(failing, NONE))).toEqual(['.handler', '..-SELECT price×5', '..q2'])
  })

  test('closing a row hides what is under it', () => {
    const trace = traceOf(
      span('root', null, 0),
      span('handler', 'root', 1),
      span('db', 'handler', 2),
    )
    const [, handler] = rowsOf(trace, NONE)
    if (!handler) throw new Error('no handler')
    const closed = withRow(NONE, handler, false)
    expect(lines(rowsOf(trace, closed))).toEqual(['.root', '..-handler'])
    expect(withRow(closed, handler, true).size).toBe(0)
  })

  test('what the reader picked is on screen whatever is closed around it', () => {
    const trace = traceOf(span('handler', null, 0), ...queries(6))
    const rows = rowsOf(trace, new Set(['handler']), nodeOf(trace, 'q3'))
    expect(lines(rows)).toContain('...q3')
    const [handler, group, first] = rows
    const picked = nodeOf(trace, 'q3')
    expect([handler, group, first].map((row) => row && hides(row, picked))).toEqual([
      true,
      true,
      false,
    ])
  })
})

describe('treeMove', () => {
  const rows = rowsOf(
    traceOf(
      span('root', null, 0),
      span('handler', 'root', 1),
      ...queries(6),
      span('render', 'handler', 90),
    ),
    NONE,
  )

  test('up, down and the ends stop at the edge', () => {
    expect(treeMove(rows, 0, 'ArrowDown')).toEqual({ kind: 'focus', index: 1 })
    expect(treeMove(rows, 0, 'ArrowUp')).toBeUndefined()
    expect(treeMove(rows, 1, 'End')).toEqual({ kind: 'focus', index: 3 })
    expect(treeMove(rows, 3, 'ArrowDown')).toBeUndefined()
  })

  test('right opens, then steps in; left closes, then steps out', () => {
    expect(treeMove(rows, 2, 'ArrowRight')).toEqual({ kind: 'toggle' })
    expect(treeMove(rows, 0, 'ArrowRight')).toEqual({ kind: 'focus', index: 1 })
    expect(treeMove(rows, 3, 'ArrowRight')).toBeUndefined()
    expect(treeMove(rows, 1, 'ArrowLeft')).toEqual({ kind: 'toggle' })
    expect(treeMove(rows, 3, 'ArrowLeft')).toEqual({ kind: 'focus', index: 1 })
  })

  test('Enter picks a span and opens repeats; other keys belong to the page', () => {
    expect(treeMove(rows, 1, 'Enter')).toEqual({ kind: 'select' })
    expect(treeMove(rows, 2, ' ')).toEqual({ kind: 'toggle' })
    expect(treeMove(rows, 1, 'x')).toBeUndefined()
  })
})

describe('axis', () => {
  test('labels land on round times; a line too near the edge goes without', () => {
    expect(axisTicks(842).map((tick) => tick.label)).toEqual([
      '0',
      '200ms',
      '400ms',
      '600ms',
      undefined,
    ])
    expect(axisTicks(10_600).map((tick) => tick.label)).toEqual([
      '0',
      '2s',
      '4s',
      '6s',
      '8s',
      undefined,
    ])
    expect(axisTicks(0.9).map((tick) => tick.label)).toEqual([
      '0',
      '0.2ms',
      '0.4ms',
      '0.6ms',
      '0.8ms',
    ])
    expect(axisTicks(7_300).map((tick) => tick.label)).toEqual(['0', '2s', '4s', '6s'])
    expect(axisTicks(200_000).map((tick) => tick.label)).toEqual(['0', '1m', '2m', '3m'])
    expect(axisTicks(12_600_000).map((tick) => tick.label)).toEqual(['0', '1h', '2h', '3h'])
  })

  test('a reading never covers half a label: one it would touch is not drawn', () => {
    const ticks = axisTicks(182)
    const labelsAt = (share: number, reading: string) =>
      ticksBeside(ticks, { share, axisWidth: 390 }, reading).map((tick) => tick.label)

    expect(ticks.map((tick) => tick.label)).toEqual(['0', '50ms', '100ms', '150ms'])
    expect(labelsAt(90 / 182, '90ms')).toEqual(['0', '50ms', undefined, '150ms'])
    expect(labelsAt(96 / 182, '96ms')).toEqual(['0', '50ms', '100ms', '150ms'])
    expect(labelsAt(0, '0ms')).toEqual([undefined, '50ms', '100ms', '150ms'])
    expect(labelsAt(1, '182ms')).toEqual(['0', '50ms', '100ms', undefined])
  })

  test('a trace without any length has a beginning', () => {
    expect(axisTicks(0)).toEqual([{ percent: 0, label: '0' }])
    expect(tickLabel(150_000)).toBe('2m 30s')
  })

  test('a mark is always visible and never past the end', () => {
    expect(markStyle({ from: 50, to: 75 }, 100)).toEqual({
      left: 'min(50%, 100% - 2px)',
      width: 'max(2px, 25%)',
    })
    expect(markStyle({ from: 0, to: 0 }, 0).width).toBe('max(2px, 0%)')
  })
})

describe('marks', () => {
  test('a span with others under it is firm only where it worked, and slivers are left out', () => {
    const trace = traceOf(
      span('root', null, 0, { durationMs: 1_000 }),
      span('a', 'root', 200, { durationMs: 300 }),
      span('b', 'root', 501, { durationMs: 499 }),
    )
    expect(ownMarks(trace.root, trace.durationMs)).toEqual([{ from: 0, to: 200 }])
    expect(ownMarks(nodeOf(trace, 'a'), trace.durationMs)).toEqual([{ from: 200, to: 500 }])
  })

  test('repeats side by side are one mark, a gap that can be seen stays a gap', () => {
    const trace = traceOf(
      span('root', null, 0, { durationMs: 1_000 }),
      span('q1', 'root', 0),
      span('q2', 'root', 11),
      span('q3', 'root', 600),
    )
    expect(repeatMarks(trace.root.children, trace.durationMs)).toEqual([
      { from: 0, to: 21 },
      { from: 600, to: 610 },
    ])
  })
})

describe('nextFailed', () => {
  const failed = { status: 'error' } as const
  const trace = traceOf(
    span('root', null, 0),
    span('a', 'root', 1, failed),
    span('b', 'root', 2, failed),
    span('c', 'root', 3, failed),
  )
  const step = (from: string, by: 1 | -1) => nextFailed(trace, nodeOf(trace, from), by).span.spanId

  test('goes round, and starts at either end from a span that did not fail', () => {
    expect([step('a', 1), step('c', 1), step('a', -1)]).toEqual(['b', 'a', 'c'])
    expect([step('root', 1), step('root', -1)]).toEqual(['a', 'c'])
  })
})

describe('what a line is called aloud', () => {
  const words = { name: 'POST /quote', service: 'tax', took: '1.2s' }

  test('starts with what the line prints, in the order it prints it', () => {
    expect(spokenLine({ ...words, isServiceShown: true })).toBe('POST /quote, tax, 1.2s')
    expect(spokenLine({ ...words, isServiceShown: true, count: 1_200 })).toBe(
      'POST /quote ×1,200, tax, 1.2s together',
    )
  })

  test('ends with what only the eye would get: the color, and the service of the line above', () => {
    expect(spokenLine({ ...words, isServiceShown: false, isFailed: true })).toBe(
      'POST /quote, 1.2s, failed, tax',
    )
  })
})
