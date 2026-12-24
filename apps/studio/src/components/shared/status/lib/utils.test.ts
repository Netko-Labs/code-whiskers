import { describe, expect, test } from 'bun:test'
import type { RingState } from './types'
import { brushRing, brushWeight, gaugeDash, ringArc } from './utils'

describe('ringArc', () => {
  test('every dash pattern goes round exactly once', () => {
    const repeats: Partial<Record<RingState, number>> = { broken: 3, dashed: 8 }
    for (const state of ['open', 'closed', 'broken', 'dashed', 'running'] as const) {
      const parts = (ringArc(state).dash ?? '').split(' ').map(Number)
      const once = parts.reduce((total, part) => total + part, 0)
      expect(once * (repeats[state] ?? 1)).toBeCloseTo(100, 1)
    }
  })

  test('progress is as long as the work done, and nothing done draws nothing', () => {
    expect(ringArc('progress', 0.4).dash).toBe('40 100')
    expect(ringArc('progress', 0).dash).toBeNull()
    expect(ringArc('progress', 7).dash).toBe('100 100')
    expect(ringArc('progress', Number.NaN).dash).toBeNull()
  })
})

describe('the brush', () => {
  test('lands blunt, runs full, dries thin', () => {
    expect(brushWeight(0)).toBeLessThan(brushWeight(0.08))
    expect(brushWeight(0.98)).toBeLessThan(brushWeight(0.5))
  })

  test('draws one closed outline inside its box', () => {
    const path = brushRing(12)
    expect(path.startsWith('M')).toBe(true)
    expect(path.endsWith('Z')).toBe(true)
    const numbers = path.match(/-?[\d.]+/g)?.map(Number) ?? []
    expect(numbers).toHaveLength(13 * 2 * 2)
    expect(numbers.every((n) => n > 0 && n < 100)).toBe(true)
  })

  test('reveals no more than all of it', () => {
    expect(gaugeDash(2)).toBe('100 100')
    expect(gaugeDash(-1)).toBe('0 100')
  })
})
