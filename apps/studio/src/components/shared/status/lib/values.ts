import type { RingSize, Tone } from './types'

export const TONE_DOT: Record<Tone, string> = {
  error: 'bg-severity-error',
  warning: 'bg-severity-warning',
  resolved: 'bg-severity-resolved',
  info: 'bg-severity-info',
  neutral: 'bg-rule-strong',
}

/** Severity text needs more contrast than a dot; neutral text is simply muted. */
export const TONE_INK: Record<Tone, string> = {
  error: 'text-severity-error-ink',
  warning: 'text-severity-warning-ink',
  resolved: 'text-severity-resolved-ink',
  info: 'text-severity-info-ink',
  neutral: 'text-muted-foreground',
}

/** For what an SVG draws in `currentColor`: a ring, a gauge, the line of a chart. */
export const TONE_STROKE: Record<Tone, string> = {
  error: 'text-severity-error',
  warning: 'text-severity-warning',
  resolved: 'text-severity-resolved',
  info: 'text-severity-info',
  neutral: 'text-muted-foreground',
}

export const RING_SIZE: Record<RingSize, string> = {
  sm: 'size-3',
  md: 'size-4',
  lg: 'size-5',
}

/** In the 16-unit viewBox, so every size lands near 1.75px on screen. */
export const RING_STROKE: Record<RingSize, number> = { sm: 2.25, md: 1.75, lg: 1.5 }

export const GAUGE_CENTER = 50
export const GAUGE_RADIUS = 40
export const GAUGE_WEIGHT = 9
/** Degrees: the stroke starts just past the opening and runs clockwise almost back to it. */
export const GAUGE_START = -36
export const GAUGE_SWEEP = 348
