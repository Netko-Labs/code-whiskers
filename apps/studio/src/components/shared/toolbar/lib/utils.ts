import { SEGMENT_STEPS } from './values'

/** Where an arrow key lands: round the ends, as a native radio group does. */
export function segmentAfter(key: string, current: number, count: number): number {
  const step = SEGMENT_STEPS[key]
  return step === undefined || count === 0 ? -1 : (current + step + count) % count
}
