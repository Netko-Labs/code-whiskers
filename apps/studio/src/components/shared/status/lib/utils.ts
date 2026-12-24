import type { RingArc, RingState } from './types'
import { GAUGE_CENTER, GAUGE_RADIUS, GAUGE_START, GAUGE_SWEEP, GAUGE_WEIGHT } from './values'

const FULL_TURN = 100

function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

const OPEN: RingArc = { dash: '80 20', turn: -9, cap: 'round', hasTrack: false, isTurning: false }

/** Dashes are percent of the circumference. The opening sits at half past one, like the mark's. */
export function ringArc(state: RingState, value = 0): RingArc {
  if (state === 'open') return OPEN
  if (state === 'closed') return { ...OPEN, dash: `${FULL_TURN} 0` }
  if (state === 'broken') return { ...OPEN, dash: '22 11.333', turn: -76 }
  if (state === 'dashed') return { ...OPEN, dash: '6 6.5', turn: -90, cap: 'butt' }
  if (state === 'running') {
    return { ...OPEN, dash: '28 72', turn: -90, hasTrack: true, isTurning: true }
  }
  const done = clamp(value) * FULL_TURN
  // A zero-length dash with round caps still paints a dot, which would read as progress.
  return { ...OPEN, dash: done > 0 ? `${done} ${FULL_TURN}` : null, turn: -90, hasTrack: true }
}

export function gaugeDash(value: number): string {
  return `${clamp(value) * FULL_TURN} ${FULL_TURN}`
}

/** A brush lands blunt, runs full, then dries out to a thin tail; `t` runs 0 → 1 along the stroke. */
export function brushWeight(t: number): number {
  const body = t < 0.05 ? 0.5 + (0.5 * t) / 0.05 : 1 - 0.68 * ((t - 0.05) / 0.95) ** 1.7
  return GAUGE_WEIGHT * (body + 0.045 * Math.sin(t * 23) + 0.03 * Math.sin(t * 57))
}

/** The outline of one stroke round the gauge: out along the far edge, back along the near one. */
export function brushRing(steps = 72): string {
  const edge = (index: number, side: 1 | -1) => {
    const t = index / steps
    const angle = ((GAUGE_START + GAUGE_SWEEP * t) * Math.PI) / 180
    const radius = GAUGE_RADIUS + 0.7 * Math.sin(t * 9) + (side * brushWeight(t)) / 2
    const x = GAUGE_CENTER + radius * Math.cos(angle)
    const y = GAUGE_CENTER + radius * Math.sin(angle)
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  }
  const out = Array.from({ length: steps + 1 }, (_, index) => edge(index, 1))
  const back = Array.from({ length: steps + 1 }, (_, index) => edge(steps - index, -1))
  return `M${[...out, ...back].join('L')}Z`
}
