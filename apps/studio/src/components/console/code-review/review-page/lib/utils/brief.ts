import type { WhiskersMergeBrief, WhiskersReview } from '@/integrations/whiskers'
import { isBlocking, type ReviewedFinding, summaryLines } from '../../../shared/review-model'
import type { ReviewThread } from '../../../shared/review-thread'
import type { StandingOut } from '../types'
import { DOCS_NOT_READ, NOTE_QUERY_WORDS } from '../values'
import { isWithdrawn } from './findings'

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

const isUnchecked = (entry: ReviewedFinding): boolean =>
  entry.status === 'outdated' || (entry.status === 'answered' && !isWithdrawn(entry))

/** What a person should know before merging that no fix says: it went away, or nobody looked. */
export function standingOut(
  { entries, basis }: Pick<ReviewThread, 'entries' | 'basis'>,
  brief: WhiskersMergeBrief | undefined,
): StandingOut {
  const { remarks = [], memorySkipped = [], diffScope } = basis ?? {}
  const known = new Set(entries.map(({ finding }) => finding.fingerprint))
  const without = [...new Set([...remarks, ...(brief?.remarks ?? [])])]
  return {
    unfixed: entries.filter((entry) => isBlocking(entry.finding.severity) && isUnchecked(entry)),
    waived: (brief?.waived ?? []).filter(
      ({ fingerprint }) => fingerprint && !known.has(fingerprint),
    ),
    hotspots: brief?.hotspots ?? [],
    remarks: diffScope === 'docs' ? [DOCS_NOT_READ, ...without] : without,
    skippedNotes: memorySkipped,
  }
}

export const isNothingOut = (out: StandingOut): boolean =>
  Object.values(out).every((parts) => parts.length === 0)

/** Nothing to look at twice, and why that can be said. */
export function nothingOutWords({ entries }: Pick<ReviewThread, 'entries'>): string {
  const held = entries.some(({ finding }) => isBlocking(finding.severity))
  const why = held ? 'what held the merge is settled' : 'no finding holds the merge'
  return `Nothing stands out: every reviewable file was read, and ${why}.`
}

/** Opens Memory on one note: every word of a search has to be in it. */
export const noteQuery = (body: string): string =>
  body.trim().split(/\s+/).slice(0, NOTE_QUERY_WORDS).join(' ')
