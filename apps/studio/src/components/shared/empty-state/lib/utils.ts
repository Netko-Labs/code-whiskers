import type { NoMatchTextInput } from './types'

/** "No release fits these filters and matches “4.2”." */
export function noMatchText({ noun, query, isFiltered }: NoMatchTextInput): string {
  const words = query.trim()
  const reasons = [isFiltered && 'fits these filters', words && `matches “${words}”`]
  return `No ${noun} ${reasons.filter(Boolean).join(' and ')}.`
}
