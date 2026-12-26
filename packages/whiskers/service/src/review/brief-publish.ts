import { createLogger } from '@code-whiskers/logger'
import { isLeftByPause } from '../mutations'
import { getLoopHistory, getNewestAttempt, getStackPlace, hasStandingVerdict } from '../queries'
import { createTurns } from '../shared/turns'
import { type BriefInput, buildMergeBrief, type MergeBrief, upsertBriefComment } from './brief'
import { dismissalWordsAmong } from './dismissed'
import { keyOfPull, nameOfPull, type PrRef } from './github'

const logger = createLogger('whiskers-review')

/** A failed second reading of the same commit follows the usual standing-verdict check. */
async function unreadHeadOf(
  { owner, repo, prNumber }: PrRef,
  reviewed?: string,
): Promise<BriefInput['unreadHead']> {
  const { attempt, pull } = await getNewestAttempt(owner, repo, prNumber)
  if (!attempt || attempt.headSha !== pull?.headSha) return
  const sha = attempt.headSha
  if (isLeftByPause(attempt)) return { sha, reason: 'paused' }
  if (attempt.status === 'failed' && sha !== reviewed) return { sha, reason: 'failed' }
}

/** The brief for a pull request's latest round, from what is stored. */
export async function mergeBriefOf(ref: PrRef): Promise<MergeBrief | null> {
  const history = await getLoopHistory(ref.owner, ref.repo, ref.prNumber)
  const { reviews, findings } = history
  const dismissalOf = await dismissalWordsAmong(`${ref.owner}/${ref.repo}`, history)
  const latest = reviews.at(-1)
  const { dismissed = [], standing = [] } = Object.groupBy(findings, (row) =>
    row.reviewId === latest?.id && dismissalOf(row) ? 'dismissed' : 'standing',
  )
  const unreadHead = await unreadHeadOf(ref, latest?.headSha)
  const isStanding = latest && !unreadHead && (await hasStandingVerdict(ref, latest.headSha))
  return buildMergeBrief({
    pr: nameOfPull(ref),
    unreadHead,
    isReplaced: !isStanding,
    place: await getStackPlace(ref),
    reviews,
    findings: standing,
    dismissed,
    dismissalOf,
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
