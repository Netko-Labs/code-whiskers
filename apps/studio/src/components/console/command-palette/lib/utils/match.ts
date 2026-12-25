import type { PaletteCommand } from '../types'

const ISSUE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const PULL_REQUEST_URL = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)\b/

export function looksLikeIssueId(query: string): boolean {
  return ISSUE_ID.test(query.trim())
}

/** What the server is asked for. A pull request's address is copied from GitHub more than typed. */
export function needleOf(query: string): string {
  const words = query.trim()
  const [, slug, number] = PULL_REQUEST_URL.exec(words) ?? []
  return slug ? `${slug}#${number}` : words
}

/** Its name comes first: what is called what was typed stands above what only mentions it. */
export const wordsOf = ({ label, hint = '', keywords = [] }: PaletteCommand): string[] => [
  label,
  hint,
  ...keywords,
]
