import type { PatternLines, PatternPart } from './types'
import { MIN_LITERAL, PLACEHOLDER_WORDS, WORDLESS_LINES } from './values'

const PLACEHOLDER = /(<(?:n|id|hex|uuid|str|time|email)>)/
/** An address or a version is several numbers with only a dot between them, and one thing that varies. */
const VARYING_RUN =
  /<(?:n|id|hex|uuid|str|time|email)>(?:[.:/_-]*<(?:n|id|hex|uuid|str|time|email)>)*/g

/** Literal text and the placeholders grouping put in its place, to tell the varying parts apart. */
export function patternParts(pattern: string): PatternPart[] {
  return pattern
    .split(PLACEHOLDER)
    .filter(Boolean)
    .map((text) => ({ text, isVariable: PLACEHOLDER_WORDS.has(text) }))
}

/** The pattern as a title: what varies is an ellipsis, not a mask to decipher. */
export function patternWords(pattern: string): string {
  return pattern.replace(VARYING_RUN, '…') || WORDLESS_LINES
}

/**
 * The longest piece of a pattern that its lines really contain. Grouping collapses spaces and cuts
 * long lines short, so a sample has the last word; and its first line comes first, because the stack
 * under it is one that other errors have too.
 */
export function literalOf(pattern: string, sample?: string): string | undefined {
  const pieces = patternParts(pattern)
    .filter((part) => !part.isVariable)
    .map((part) => part.text.trim())
    .filter((text) => text.length >= MIN_LITERAL)
    .sort((a, b) => b.length - a.length)
  if (sample === undefined) return pieces[0]
  const [firstLine = ''] = sample.split('\n')
  return (
    pieces.find((text) => firstLine.includes(text)) ?? pieces.find((text) => sample.includes(text))
  )
}

/** The explorer's own filters for the lines of one pattern. */
export function patternFilter({ service, pattern, sample }: PatternLines) {
  return { service, q: literalOf(pattern, sample) }
}
