import { DEFAULT_BOT_HANDLE } from '@code-whiskers/studio-domain'
import { type TriageRecord, triageKey } from '@/integrations/studio-api'
import type { WhiskersFinding, WhiskersPullRequestReviews } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import { findingRef } from '../../../../shared/console-data'
import { basisPush, findingsAsOf, pullTitle, roundLines, threadFacts } from '../../review-model'
import { DISMISS_NOTE } from '../constants'
import type { ReviewThread } from '../types'
import { dismissalsOf } from './dismissals'

/** The note this console leaves by itself says nothing that the fold does not. */
const saidWith = (record: TriageRecord | undefined): string | null =>
  record?.note && record.note !== DISMISS_NOTE ? record.note : null

/**
 * The standing is always the newest one; the findings are read as of `reviewId`, or as of now for
 * null and for a review too old to come along with the rest.
 */
export function readThread(
  data: WhiskersPullRequestReviews,
  reviewId: string | null,
  records: ReadonlyMap<string, TriageRecord>,
): ReviewThread | null {
  const { pushes, findings } = data
  const [latest] = pushes
  if (!latest) return null

  const slug = slugOf(latest)
  const dismissalOf = (finding: WhiskersFinding) =>
    dismissalsOf(
      findingRef(slug, finding),
      (ref) => records.get(triageKey(ref)),
      finding.dismissedAs,
    )[0]
  const isDismissed = (finding: WhiskersFinding) => dismissalOf(finding) !== undefined
  const facts = threadFacts(data, isDismissed)
  if (!facts) return null

  const selected = pushes.find(({ id }) => id === reviewId) ?? latest
  const basis = basisPush(pushes, selected.id) ?? null
  const { owner, repo, prNumber } = latest
  return {
    slug,
    target: { owner, repo, prNumber },
    title: pullTitle(data.pull?.title ?? latest.title, prNumber),
    pull: data.pull ?? null,
    latest,
    selected,
    basis,
    facts,
    entries: basis
      ? findingsAsOf(pushes, findings, basis, isDismissed).map((entry) => {
          const ref = entry.isDismissed && dismissalOf(entry.finding)
          return ref ? { ...entry, dismissal: saidWith(records.get(triageKey(ref))) } : entry
        })
      : [],
    rounds: roundLines(pushes, findings),
    olderCount: Math.max(0, (data.total ?? 0) - pushes.length),
    botHandle: data.botHandle ?? DEFAULT_BOT_HANDLE,
  }
}
