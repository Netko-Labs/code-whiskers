import { matchOf } from '@/shared/text-match'
import { searchText } from '../../../shared/console-routing'
import { errorLineOf } from '../../../shared/error-line'
import type { PaletteCommand } from '../types'

const PULL_REQUEST_URL = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)\b/

/** What the server is asked for: of a stack trace its error, of an address on GitHub what is there. */
export function needleOf(query: string): string {
  const words = searchText(errorLineOf(query)) ?? ''
  const [, slug, number] = PULL_REQUEST_URL.exec(words) ?? []
  return slug ? `${slug}#${number}` : words
}

/** A line stays for the words the server was asked for, or a pasted address would hide what it found. */
export const fitOf = (query: string, words: string[] = []): number =>
  matchOf(needleOf(query), words)

/** Its name comes first: what is called what was typed stands above what only mentions it. */
export const wordsOf = ({ label, hint = '', keywords = [] }: PaletteCommand): string[] => [
  label,
  hint,
  ...keywords,
]
