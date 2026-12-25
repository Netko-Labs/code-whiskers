import { countOf, formatInteger } from '@/components/shared/stats'
import type { WhiskersSpan } from '@/integrations/whiskers'
import { searchText } from '../../../shared/console-routing'
import { WITHOUT_TAB } from '../../shared/telemetry-time'
import type { Interval, SpanNode, Trace, TraceDetailSearch } from './types'
import { MAX_SPANS } from './values'

export function parseTraceDetailSearch(input: Record<string, unknown>): TraceDetailSearch {
  return { ...WITHOUT_TAB, span: searchText(input.span) }
}

/** Overlapping intervals as one; those closer than `gapMs` count as touching. Expects them in order. */
export function mergeIntervals(intervals: Interval[], gapMs = 0): Interval[] {
  const merged: Interval[] = []
  for (const { from, to } of intervals) {
    const last = merged.at(-1)
    if (last && from <= last.to + gapMs) last.to = Math.max(last.to, to)
    else merged.push({ from, to })
  }
  return merged
}

export function lengthOf(intervals: Interval[]): number {
  return intervals.reduce((sum, { from, to }) => sum + to - from, 0)
}

/** What is left of `time` once everything in `busy` is taken out. */
export function idleWithin(time: Interval, busy: Interval[]): Interval[] {
  const idle: Interval[] = []
  let from = time.from
  for (const taken of mergeIntervals(busy)) {
    if (taken.from > from) idle.push({ from, to: Math.min(taken.from, time.to) })
    from = Math.max(from, taken.to)
    if (from >= time.to) return idle
  }
  return [...idle, { from, to: time.to }]
}

/** True for a parent that would close a circle: broken exporters do send them. */
function isUnder(node: SpanNode, ancestor: SpanNode): boolean {
  for (let at: SpanNode | undefined = node; at; at = at.parent) if (at === ancestor) return true
  return false
}

/** When something ran under the span; from `unreadMs` on nobody knows, so that time counts as taken. */
function busyUnder({ children }: SpanNode, unreadMs = Number.POSITIVE_INFINITY): Interval[] {
  const known = children.filter(({ time }) => time.from < unreadMs).map(({ time }) => time)
  const isCutOff = children.length > 0 && unreadMs < Number.POSITIVE_INFINITY
  return isCutOff ? [...known, { from: unreadMs, to: Number.POSITIVE_INFINITY }] : known
}

/**
 * The spans as a tree on one clock. A span whose parent never arrived stands at the top instead of
 * being dropped, and one that was delivered twice counts once.
 */
export function buildTrace(spans: WhiskersSpan[]): Trace | undefined {
  const byId = new Map(spans.map((span) => [span.spanId, span]))
  const startMs = spans.reduce(
    (ms, span) => Math.min(ms, span.startTime.getTime()),
    Number.POSITIVE_INFINITY,
  )
  const ordered = [...byId.values()]
    .map((span): SpanNode => {
      const from = span.offsetMs ?? span.startTime.getTime() - startMs
      const time = { from, to: from + span.durationMs }
      const hasFailure = span.status === 'error'
      return { span, parent: undefined, children: [], time, own: [], ownMs: 0, hasFailure }
    })
    .sort((a, b) => a.time.from - b.time.from || b.time.to - a.time.to)
  const nodes = new Map(ordered.map((node) => [node.span.spanId, node]))

  const roots: SpanNode[] = []
  for (const node of ordered) {
    const parent = nodes.get(node.span.parentSpanId ?? '')
    if (!parent || isUnder(parent, node)) roots.push(node)
    else {
      node.parent = parent
      parent.children.push(node)
    }
  }
  const failed = ordered.filter((node) => node.hasFailure)
  for (const node of failed) {
    for (let at = node.parent; at && !at.hasFailure; at = at.parent) at.hasFailure = true
  }
  const last = nodes.get(spans[MAX_SPANS - 1]?.spanId ?? '')
  for (const node of ordered) {
    node.own = idleWithin(node.time, busyUnder(node, last?.time.from))
    node.ownMs = lengthOf(node.own)
  }

  const root = roots.find((node) => !node.span.parentSpanId) ?? roots[0]
  if (!root) return undefined
  return {
    root,
    roots,
    nodes,
    startedAt: new Date(startMs),
    durationMs: ordered.reduce((ms, node) => Math.max(ms, node.time.to), 0),
    services: [...new Set(ordered.map((node) => node.span.service))],
    failed,
    isCutOff: root.span.parentSpanId !== null,
    isPartial: last !== undefined,
    lateFailures: Math.max(0, spans.length - MAX_SPANS),
  }
}

export function sizeNote(trace: Trace, stored?: number): string {
  const { nodes, services, isPartial, lateFailures } = trace
  const where = countOf(services.length, 'service')
  if (!isPartial) return `${countOf(nodes.size, 'span')} in ${where}`
  const first = `The first ${formatInteger(nodes.size - lateFailures)}`
  const failures = lateFailures > 0 ? `, and ${formatInteger(lateFailures)} that failed later` : ''
  return `${first} ${stored ? `of ${countOf(stored, 'span')}` : 'spans'} in ${where}${failures}`
}

/** Where to look first: the failure that did not come from further down, else the request itself. */
export function spanToExplain({ failed, root }: Trace): SpanNode {
  return failed.find((node) => !node.children.some((child) => child.hasFailure)) ?? root
}
