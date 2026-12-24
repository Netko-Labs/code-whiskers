import { formatInteger } from '@/components/shared/stats'
import { formatDuration } from '../../../shared/telemetry-time'
import { type Interval, mergeIntervals, type SpanNode, type Trace } from '../../lib'
import type {
  AxisReading,
  AxisTick,
  LineWords,
  SpanRowShape,
  TreeMove,
  WaterfallRow,
} from './types'
import {
  AXIS_CHARACTER,
  AXIS_LABEL_INSET,
  CLOCK_STEPS_MS,
  LAST_LABEL_PERCENT,
  MAX_TICKS,
  MIN_REPEATS,
  READING_TURNS_AT,
  THINNEST_MARK,
} from './values'

function callOf({ span }: SpanNode): string {
  return `${span.service}\n${span.name}`
}

/** Siblings, with a call that was made many times gathered where it was first made. */
function gathered(siblings: SpanNode[]): (SpanNode | SpanNode[])[] {
  const repeats = new Map<string, SpanNode[]>()
  for (const node of siblings) {
    if (node.hasFailure) continue
    const alike = repeats.get(callOf(node))
    if (alike) alike.push(node)
    else repeats.set(callOf(node), [node])
  }
  return siblings.flatMap((node) => {
    const alike = node.hasFailure ? undefined : repeats.get(callOf(node))
    if (!alike || alike.length < MIN_REPEATS) return [node]
    return alike[0] === node ? [alike] : []
  })
}

/** A span and everything above it. */
export function lineageOf(node: SpanNode | undefined): ReadonlySet<SpanNode> {
  const lineage = new Set<SpanNode>()
  for (let at = node; at; at = at.parent) lineage.add(at)
  return lineage
}

/** Whether closing this row would hide a span of the lineage. */
export function hides(row: WaterfallRow, selected: SpanNode): boolean {
  const lineage = lineageOf(selected)
  if (row.kind === 'group') return row.nodes.some((node) => lineage.has(node))
  return row.node !== selected && lineage.has(row.node)
}

/**
 * The lines on screen, top to bottom. `toggled` holds the rows that are not the way they start out:
 * spans open, repeats closed. Whatever the reader picked is always on screen.
 */
export function rowsOf(
  trace: Trace,
  toggled: ReadonlySet<string>,
  picked?: SpanNode,
): WaterfallRow[] {
  const lineage = lineageOf(picked)
  const rows: WaterfallRow[] = []

  const isOpen = (key: string, isOpenByDefault: boolean, isForced: boolean) =>
    isForced || isOpenByDefault !== toggled.has(key)

  const addSpan = (
    node: SpanNode,
    shape: Pick<SpanRowShape, 'level' | 'position' | 'isOpenByDefault'>,
  ) => {
    const key = node.span.spanId
    const isParent = node.children.length > 0
    const open = isOpen(key, shape.isOpenByDefault, node !== picked && lineage.has(node))
    const isHandover = node.span.service !== node.parent?.span.service
    rows.push({
      ...shape,
      kind: 'span',
      key,
      node,
      isHandover,
      isOpen: isParent ? open : undefined,
    })
    if (isParent && open) addSiblings(node.children, shape.level + 1)
  }

  const addSiblings = (siblings: SpanNode[], level: number) => {
    const entries = gathered(siblings)
    for (const [index, entry] of entries.entries()) {
      const position = { index: index + 1, of: entries.length }
      if (!Array.isArray(entry)) {
        addSpan(entry, { level, position, isOpenByDefault: true })
        continue
      }
      const key = `repeats:${entry[0]?.span.spanId}`
      const open = isOpen(
        key,
        false,
        entry.some((node) => lineage.has(node)),
      )
      rows.push({
        kind: 'group',
        key,
        level,
        position,
        nodes: entry,
        isOpen: open,
        isOpenByDefault: false,
      })
      if (!open) continue
      for (const [place, node] of entry.entries()) {
        const at = { index: place + 1, of: entry.length }
        addSpan(node, { level: level + 1, position: at, isOpenByDefault: false })
      }
    }
  }

  addSiblings(trace.roots, 1)
  return rows
}

/** `toggled` with this row open or closed, whichever way it starts out. */
export function withRow(
  toggled: ReadonlySet<string>,
  row: WaterfallRow,
  isOpen: boolean,
): ReadonlySet<string> {
  const next = new Set(toggled)
  if (isOpen === row.isOpenByDefault) next.delete(row.key)
  else next.add(row.key)
  return next
}

/** A line's name aloud: what it prints, in that order, then what it leaves to the eye. */
export function spokenLine(words: LineWords): string {
  const { name, service, isServiceShown, took, count, isFailed } = words
  return [
    count ? `${name} ×${formatInteger(count)}` : name,
    isServiceShown && service,
    count ? `${took} together` : took,
    isFailed && 'failed',
    !isServiceShown && service,
  ]
    .filter(Boolean)
    .join(', ')
}

/** The keys of a tree: up and down between lines, right into one, left out of it. */
export function treeMove(rows: WaterfallRow[], index: number, key: string): TreeMove | undefined {
  const row = rows[index]
  if (!row) return undefined
  const focus = (target: number): TreeMove | undefined =>
    target === index || !rows[target] ? undefined : { kind: 'focus', index: target }

  if (key === 'ArrowDown' || key === 'j') return focus(index + 1)
  if (key === 'ArrowUp' || key === 'k') return focus(index - 1)
  if (key === 'Home') return focus(0)
  if (key === 'End') return focus(rows.length - 1)
  if (key === 'Enter' || key === ' ') return { kind: row.kind === 'span' ? 'select' : 'toggle' }
  if (key === 'ArrowRight') {
    if (row.isOpen === undefined) return undefined
    return row.isOpen ? focus(index + 1) : { kind: 'toggle' }
  }
  if (key !== 'ArrowLeft') return undefined
  if (row.isOpen) return { kind: 'toggle' }
  let parent = index - 1
  while (parent > 0 && (rows[parent]?.level ?? 0) >= row.level) parent -= 1
  return row.level > 1 ? focus(parent) : undefined
}

/** Where a mark sits on the axis, never thinner than two pixels nor past the end. */
export function markStyle({ from, to }: Interval, durationMs: number) {
  const percent = (ms: number) => (durationMs > 0 ? (ms / durationMs) * 100 : 0)
  return {
    left: `min(${percent(from)}%, 100% - 2px)`,
    width: `max(2px, ${percent(to - from)}%)`,
  }
}

/**
 * The firm part of a bar: the stretches worth a mark, or all of a span with nothing under it and of
 * one too short to tell its parts apart.
 */
export function ownMarks(node: SpanNode, durationMs: number): Interval[] {
  const isMark = ({ from, to }: Interval) => to - from >= durationMs * THINNEST_MARK
  if (node.children.length === 0 || !isMark(node.time)) return [node.time]
  return node.own.filter(isMark)
}

/** A group's bars, those nobody could tell apart drawn as one. */
export function repeatMarks(nodes: SpanNode[], durationMs: number): Interval[] {
  return mergeIntervals(
    nodes.map((node) => node.time),
    durationMs * THINNEST_MARK,
  )
}

function tickStep(durationMs: number): number {
  const least = durationMs / MAX_TICKS
  const decade = 10 ** Math.floor(Math.log10(least))
  const decimal = [1, 2, 5, 10].map((unit) => unit * decade).find((step) => step >= least)
  if (decimal && decimal < 10_000) return decimal
  return CLOCK_STEPS_MS.find((step) => step >= least) ?? least
}

/** `0.2ms`, `400ms`, `1.5s`, `2m 30s`, `6h`: as short as the step allows. */
export function tickLabel(ms: number): string {
  if (ms === 0) return '0'
  if (ms < 1_000) return `${Number(ms.toPrecision(3))}ms`
  if (ms < 60_000) return `${Number((ms / 1_000).toPrecision(3))}s`
  return formatDuration(ms).replace(/ 0[ms]$/, '')
}

/** Round times along the trace, starting at its first moment. */
export function axisTicks(durationMs: number): AxisTick[] {
  if (durationMs <= 0) return [{ percent: 0, label: '0' }]
  const step = tickStep(durationMs)
  const ticks: AxisTick[] = []
  for (let index = 0; ; index += 1) {
    const percent = ((step * index) / durationMs) * 100
    if (percent > 100) return ticks
    ticks.push(
      percent > LAST_LABEL_PERCENT ? { percent } : { percent, label: tickLabel(step * index) },
    )
  }
}

/** The reading lies over the labels: half of `100ms` left beside `90ms` would be a third time. */
export function ticksBeside(
  ticks: AxisTick[],
  { share, axisWidth }: AxisReading,
  reading: string,
): AxisTick[] {
  const width = reading.length * AXIS_CHARACTER + 2 * AXIS_LABEL_INSET
  const from = share * axisWidth - (share > READING_TURNS_AT ? width : 0)
  return ticks.map((tick) => {
    if (!tick.label) return tick
    const start = (tick.percent / 100) * axisWidth + AXIS_LABEL_INSET
    const end = start + tick.label.length * AXIS_CHARACTER
    return end < from || start > from + width ? tick : { percent: tick.percent }
  })
}

/** The failed span after (or before) this one in the order they began, round and round. */
export function nextFailed({ failed }: Trace, current: SpanNode, step: 1 | -1): SpanNode {
  const index = failed.indexOf(current)
  const from = index < 0 ? (step === 1 ? -1 : 0) : index
  return failed[(from + step + failed.length) % failed.length] ?? current
}
