import { formatInteger } from '@/components/shared/stats'
import type { WhiskersReview } from '@/integrations/whiskers'
import type { PushCoverage, UnreadFile } from '../types'
import {
  INTERRUPTED_PATTERN,
  PARTIAL_PATTERN,
  UNANSWERED,
  UNREAD_NAME,
  UNREAD_PREFIX,
} from '../values'

export function slugOf({ owner, repo }: Pick<WhiskersReview, 'owner' | 'repo'>): string {
  return `${owner}/${repo}`
}

export function pullRequestUrl(slug: string, prNumber: number): string {
  return `https://github.com/${slug}/pull/${prNumber}`
}

export function blobUrl(slug: string, sha: string, file: string, line?: number | null): string {
  const anchor = line ? `#L${line}` : ''
  return `https://github.com/${slug}/blob/${sha}/${encodeURI(file)}${anchor}`
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7)
}

export function diffLabel({
  additions,
  deletions,
}: Pick<WhiskersReview, 'additions' | 'deletions'>): string | null {
  if (additions === null && deletions === null) return null
  return `+${formatInteger(additions ?? 0)} −${formatInteger(deletions ?? 0)}`
}

export function isPartialReview(summary: string | null): boolean {
  return !!summary && PARTIAL_PATTERN.test(summary)
}

export function isInterrupted({ summary }: Pick<WhiskersReview, 'summary'>): boolean {
  return !!summary && INTERRUPTED_PATTERN.test(summary)
}

export function pushCoverage(summary: string | null): PushCoverage | null {
  const match = summary?.match(PARTIAL_PATTERN)
  return match ? { skipped: Number(match[1]), total: Number(match[2]) } : null
}

function unreadLineOf(summary: string | null): string {
  const line = isPartialReview(summary) ? summary?.split('\n')[1] : undefined
  return line?.startsWith(UNREAD_PREFIX) ? line.slice(UNREAD_PREFIX.length) : ''
}

/** The files no model read whole. The summary names the first ten of them, each with its reason. */
export function unreadFilesOf({
  summary,
  unreadFiles = [],
}: Pick<WhiskersReview, 'summary' | 'unreadFiles'>): UnreadFile[] {
  const named = [...unreadLineOf(summary).matchAll(UNREAD_NAME)].map(([, file = '', why]) => ({
    file: file.trim(),
    reason: why === UNANSWERED ? ('no_answer' as const) : ('too_long' as const),
  }))
  const reasons = new Map(named.map(({ file, reason }) => [file, reason]))
  return unreadFiles.length > 0
    ? unreadFiles.map((file) => ({ file, reason: reasons.get(file) ?? null }))
    : named
}

/** Nothing failed, so the next review would leave out the same. */
export function isLeftToPerson(files: UnreadFile[]): boolean {
  return files.some(({ reason }) => reason === 'too_long') && !files.some(isReadNextTime)
}

export function isReadNextTime({ reason }: UnreadFile): boolean {
  return reason === 'no_answer'
}

/** What the change does, a line each and points marked alike, without what the review says of itself. */
export function summaryLines(summary: string | null): string[] {
  if (!summary) return []
  const lines = isPartialReview(summary) ? summary.split('\n').slice(1) : summary.split('\n')
  return lines
    .filter((line) => !line.startsWith(UNREAD_PREFIX))
    .map((line) => line.trim().replace(/^[•\-*]\s+/, '- '))
    .filter(Boolean)
}

/** How long the reviewer read, or null where nobody noted when it began. */
export function readingTime({
  startedAt,
  completedAt,
}: Pick<WhiskersReview, 'startedAt' | 'completedAt'>): string | null {
  if (!startedAt || !completedAt) return null
  const seconds = Math.max(1, Math.round((completedAt.getTime() - startedAt.getTime()) / 1000))
  return seconds < 90 ? `${seconds}s` : `${Math.round(seconds / 60)}m`
}
