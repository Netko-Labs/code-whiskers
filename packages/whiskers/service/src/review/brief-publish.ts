import { createLogger } from '@code-whiskers/logger'
import { getLoopHistory, getStackPlace, hasStandingVerdict } from '../queries'
import { createTurns } from '../shared/turns'
import { buildMergeBrief, type MergeBrief, upsertBriefComment } from './brief'
import { dismissedAmong } from './dismissed'
import { keyOfPull, nameOfPull, type PrRef } from './github'
import { waivedOn } from './waived'

const logger = createLogger('whiskers-review')

/** The brief for a pull request's latest round, from what is stored and what GitHub shows of it. */
export async function mergeBriefOf(ref: PrRef): Promise<MergeBrief | null> {
  const { reviews, findings } = await getLoopHistory(ref.owner, ref.repo, ref.prNumber)
  const isDismissed = await dismissedAmong(`${ref.owner}/${ref.repo}`, findings)
  const latest = reviews.at(-1)
  const { dismissed = [], standing = [] } = Object.groupBy(findings, (row) =>
    row.reviewId === latest?.id && isDismissed(row) ? 'dismissed' : 'standing',
  )
  return buildMergeBrief({
    pr: nameOfPull(ref),
    isReplaced: latest && !(await hasStandingVerdict(ref, latest.headSha)),
    place: await getStackPlace(ref),
    reviews,
    findings: standing,
    dismissed,
    waived: await waivedOn(ref),
  })
}

// A brief written from an older round must not land on top of a newer one.
const inTurn = createTurns()

async function publish(ref: PrRef): Promise<void> {
  try {
    const brief = await mergeBriefOf(ref)
    if (brief) await upsertBriefComment(ref, brief)
  } catch (error) {
    logger.warn({ ...ref, err: error }, 'merge brief not posted')
  }
}

/**
 * Brings the brief on the pull request in line with where its last round stands now. For every
 * round, docs-only pass and recompute, and for a review that broke, which may have been a second
 * one of the same commit. Whether that takes a comment is decided there. Never throws.
 */
export async function publishMergeBrief(ref: PrRef): Promise<void> {
  await inTurn(keyOfPull(ref), () => publish(ref))
}
