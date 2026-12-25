import { quotedAt, sourceLines } from '../grounding'
import type { ShownLine } from '../types'
import { codeLines } from './code-lines'
import { MIN_PROOF_CHARS } from './constants'
import type { QuotedProof } from './types'

/** Models copy the number in front of a line along with it. */
const LINE_NUMBER = /^\s*\d+: ?/gm

/** The path as the repository names it: models put `./` or `/` in front. */
export const repositoryPath = (file: string): string => file.replace(/^(?:\.?\/)+/, '')

/**
 * Where a quote that proves something stands in a file. A comment says what somebody wants to be
 * true, so it proves nothing, with or without its marker. The line number tells several places of
 * one quote apart; models count badly in a diff, so a quote that stands in one place needs none.
 */
export function provenAt(lines: ShownLine[], { file, line, evidence }: QuotedProof): number | null {
  const quote = codeLines(sourceLines((evidence ?? '').replace(LINE_NUMBER, '')), file)
  if (!quote.some(({ text }) => text.length >= MIN_PROOF_CHARS)) return null
  const code = quote.map(({ text }) => text).join('\n')
  const known = codeLines(lines, file)
  const findIn = (among: ShownLine[], near: number | null) =>
    quotedAt({ evidence: code, line: near }, among)
  const named = findIn(known, line)
  if (named !== null) return named
  const first = findIn(known, null)
  const later = known.filter(({ number }) => first !== null && number > first)
  return findIn(later, null) === null ? first : null
}
