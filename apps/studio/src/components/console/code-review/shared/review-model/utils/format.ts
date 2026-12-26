import { formatInteger } from '@/components/shared/stats'
import type { WhiskersReview } from '@/integrations/whiskers'
import type { UnreadFile } from '../types'
import {
  INTERRUPTED_PATTERN,
  NOTHING_READ_PATTERN,
  PARTIAL_PATTERN,
  READ_AGAIN_PATTERN,
  SAME_CHANGE_PATTERN,
  UNANSWERED,
  UNOPENED_PATTERN,
  UNREAD_NAME,
  UNREAD_PREFIX,
} from '../values'

/** GitHub always has a title; a pull request nobody told Whiskers much about may come without one. */
export function pullTitle(title: string | null | undefined, prNumber: number): string {
  return title ?? `Pull request #${prNumber}`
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

/** Whether there was anything that reviews read, in the change or in the push. */
export function hadSomethingToRead({ summary }: Pick<WhiskersReview, 'summary'>): boolean {
  return !NOTHING_READ_PATTERN.test(summary ?? '')
}

export function hasUnopenedFiles({ remarks = [] }: Pick<WhiskersReview, 'remarks'>): boolean {
  return remarks.some((remark) => UNOPENED_PATTERN.test(remark))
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
  return files.length > 0 && !files.some(isReadNextTime)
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

/** How many files that were read before were read again; null where the change is a new one. */
export function filesReadAgain({ summary }: Pick<WhiskersReview, 'summary'>): number | null {
  const [line = ''] = summaryLines(summary)
  const [, , files] = READ_AGAIN_PATTERN.exec(line) ?? []
  if (files) return Number(files.replaceAll(',', ''))
  return SAME_CHANGE_PATTERN.test(line) ? 0 : null
}

/** Whether they were read beside what the push changed. */
export function isPushReadToo({ summary }: Pick<WhiskersReview, 'summary'>): boolean {
  const [said, origin] = READ_AGAIN_PATTERN.exec(summaryLines(summary)[0] ?? '') ?? []
  return said !== undefined && !origin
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
