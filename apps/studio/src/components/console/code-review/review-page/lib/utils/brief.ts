import { countOf } from '@/components/shared/stats'
import type { WhiskersMergeBrief, WhiskersReview } from '@/integrations/whiskers'
import {
  isBlocking,
  isReadNextTime,
  summaryLines,
  type UnreadFile,
} from '../../../shared/review-model'
import type { ReviewThread } from '../../../shared/review-thread'
import type { StandingOut, UnreadGroup } from '../types'
import { DOCS_NOT_READ, NOTE_QUERY_WORDS } from '../values'

const isRead = ({ status }: WhiskersReview): boolean => status === 'completed'

/**
 * What the change does, from the newest review that read all of it, then what the last push added
 * when only that was read.
 */
export function changeLines({ rounds, basis }: Pick<ReviewThread, 'rounds' | 'basis'>): string[] {
  if (!basis) return []
  const whole = rounds
    .map(({ review }) => review)
    .filter((review) => isRead(review) && review.createdAt <= basis.createdAt)
    .find(({ diffScope }) => diffScope !== 'delta' && diffScope !== 'docs')
  const isAddition = whole && whole.id !== basis.id && basis.diffScope === 'delta'
  const since = isAddition ? summaryLines(basis.summary) : []
  return [...new Set([...summaryLines((whole ?? basis).summary), ...since])]
}

/** What a person should know before merging that no fix says: it went away, or nobody looked. */
export function standingOut(
  { entries, basis }: Pick<ReviewThread, 'entries' | 'basis'>,
  brief: WhiskersMergeBrief | undefined,
): StandingOut {
  const { remarks = [], memorySkipped = [], diffScope } = basis ?? {}
  return {
    unfixed: entries.filter(
      ({ status, finding }) =>
        isBlocking(finding.severity) && (status === 'answered' || status === 'outdated'),
    ),
    hotspots: brief?.hotspots ?? [],
    remarks: diffScope === 'docs' ? [DOCS_NOT_READ, ...remarks] : remarks,
    skippedNotes: memorySkipped,
  }
}

export const isNothingOut = ({ unfixed, hotspots, remarks, skippedNotes }: StandingOut): boolean =>
  unfixed.length + hotspots.length + remarks.length + skippedNotes.length === 0

/** Nothing to look at twice, and why that can be said. */
export function nothingOutWords({ entries }: Pick<ReviewThread, 'entries'>): string {
  const held = entries.some(({ finding }) => isBlocking(finding.severity))
  const why = held
    ? 'what held the merge is fixed'
    : entries.length > 0
      ? 'nothing that was raised held the merge'
      : 'nothing was raised'
  return `Nothing stands out: every file was read, and ${why}.`
}

/** One too long is left out of every review; one the model failed on is in the next again. */
export function unreadGroups(files: UnreadFile[], isOpen: boolean): UnreadGroup[] {
  const later = files.filter(isReadNextTime)
  const never = files.filter((file) => !isReadNextTime(file))
  const why = never.every(({ reason }) => reason === 'too_long')
    ? 'Too long for any review'
    : 'No review reads all of it'
  const them = never.length === 1 ? 'it' : 'them'
  return [
    {
      title:
        never.length === 1 ? 'Nobody read this file' : `Nobody read these ${never.length} files`,
      description: isOpen ? `${why}: a person reads ${them} before this merges.` : `${why}.`,
      files: never,
    },
    {
      title: `${countOf(later.length, 'file')} not read yet`,
      description: isOpen
        ? 'The model did not answer. The next review tries again.'
        : 'The model did not answer.',
      files: later,
    },
  ].filter((group) => group.files.length > 0)
}

/** Opens Memory on one note: every word of a search has to be in it. */
export const noteQuery = (body: string): string =>
  body.trim().split(/\s+/).slice(0, NOTE_QUERY_WORDS).join(' ')
