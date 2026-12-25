import { QUOTED_LETTERS } from './constants'
import type { NoMatchTextInput } from './types'

/** What somebody typed, as a sentence can hold it: of a pasted stack trace, the beginning. */
export function quoteOf(query: string): string {
  const words = query.trim()
  const isLong = words.length > QUOTED_LETTERS
  return `“${isLong ? `${words.slice(0, QUOTED_LETTERS).trimEnd()}…` : words}”`
}

/** "No release fits these filters and matches “4.2”." */
export function noMatchText({ noun, query, isFiltered }: NoMatchTextInput): string {
  const reasons = [isFiltered && 'fits these filters', query.trim() && `matches ${quoteOf(query)}`]
  return `No ${noun} ${reasons.filter(Boolean).join(' and ')}.`
}

/** The same for a menu that looks through several kinds of thing. */
export function nothingMatches(query: string): string {
  return `Nothing matches ${quoteOf(query)}.`
}
