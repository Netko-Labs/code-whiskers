import { quotedAt, sourceLines } from '../grounding'
import type { ShownLine } from '../types'
import { codeLines } from './code-lines'
import { MIN_PROOF_CHARS } from './constants'
import type { QuotedProof } from './types'

/**
 * Models copy what stands in front of a line along with it, and some set code in backticks. That is
 * the `+` of a diff, or the number a line has in the question or in what a checker's tools print.
 */
const AROUND_LINE = /^[ \t`]*(?:\+|(?:\S+:)?\d+[:→\t])?|[ \t`;,]+$/gm
/** A name or a number that goes on beside a quote is another one: `>= 5` is not in `>= 50`. */
const GOES_ON = /^(?:\w\w|\d\.|\.\d)$/

/** Unlike the quote of a finding, one that proves something may say no more than its line does. */
function isIn(shown: string, quoted: string): boolean {
  const beside = shown.split(quoted)
  return beside.slice(1).some((after, at) => {
    const edges = [
      `${beside[at]?.at(-1) ?? ''}${quoted.at(0) ?? ''}`,
      `${quoted.at(-1) ?? ''}${after.at(0) ?? ''}`,
    ]
    return !edges.some((edge) => GOES_ON.test(edge))
  })
}

/** The path as the repository names it: models put `./` or `/` in front. */
export const repositoryPath = (file: string): string => file.replace(/^(?:\.?\/)+/, '')

/**
 * Where a quote that proves something stands in a file. A comment says what somebody wants to be
 * true, so it proves nothing, with or without its marker. The line number tells several places of
 * one quote apart; models count badly in a diff, so a quote that stands in one place needs none.
 */
export function provenAt(lines: ShownLine[], { file, line, evidence }: QuotedProof): number | null {
  const quote = codeLines(sourceLines((evidence ?? '').replace(AROUND_LINE, '')), file)
  if (!quote.some(({ text }) => text.length >= MIN_PROOF_CHARS)) return null
  const code = quote.map(({ text }) => text).join('\n')
  const known = codeLines(lines, file)
  const findIn = (among: ShownLine[], near: number | null) =>
    quotedAt({ evidence: code, line: near }, among, isIn)
  const named = findIn(known, line)
  if (named !== null) return named
  const first = findIn(known, null)
  const later = known.filter(({ number }) => first !== null && number > first)
  return findIn(later, null) === null ? first : null
}
