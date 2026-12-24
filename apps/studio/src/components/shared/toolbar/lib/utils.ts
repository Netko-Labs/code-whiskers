import type { MenuOption } from './types'
import { SEGMENT_STEPS } from './values'

/** Where an arrow key lands: round the ends, as a native radio group does. */
export function segmentAfter(key: string, current: number, count: number): number {
  const step = SEGMENT_STEPS[key]
  return step === undefined || count === 0 ? -1 : (current + step + count) % count
}

/** A choice the list no longer offers still says its own name. */
export const labelsOf = (options: MenuOption[], chosen: string[]): string[] =>
  chosen.map((value) => options.find((option) => option.value === value)?.label ?? value)

/** "Lessons", or "Lessons +2" where a button has no room for three names. */
export function chosenWords(chosen: string[]): string | null {
  const [first] = chosen
  if (first === undefined) return null
  return chosen.length === 1 ? first : `${first} +${chosen.length - 1}`
}
