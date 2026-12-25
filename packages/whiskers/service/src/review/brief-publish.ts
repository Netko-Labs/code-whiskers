import { createLogger } from '@code-whiskers/logger'
import { isLeftByPause } from '../mutations'
import { getLoopHistory, getNewestAttempt, getStackPlace, hasStandingVerdict } from '../queries'
import { createTurns } from '../shared/turns'
import { buildMergeBrief, type MergeBrief, upsertBriefComment } from './brief'
import { dismissedAmong } from './dismissed'
import { keyOfPull, nameOfPull, type PrRef } from './github'

const logger = createLogger('whiskers-review')

/** The newest commit of a pull request, if nobody read it because reviews were paused. */
async function unreadHeadOf({ owner, repo, prNumber }: PrRef): Promise<string | undefined> {
  const { attempt, pull } = await getNewestAttempt(owner, repo, prNumber)
  const isNewest = attempt !== null && attempt.headSha === pull?.headSha
  return isNewest && isLeftByPause(attempt) ? attempt.headSha : undefined
}

/** The brief for a pull request's latest round, from what is stored. */
export async function mergeBriefOf(ref: PrRef): Promise<MergeBrief | null> {
  const history = await getLoopHistory(ref.owner, ref.repo, ref.prNumber)
  const { reviews, findings } = history
  const isDismissed = await dismissedAmong(`${ref.owner}/${ref.repo}`, history)
  const latest = reviews.at(-1)
  const { dismissed = [], standing = [] } = Object.groupBy(findings, (row) =>
    row.reviewId === latest?.id && isDismissed(row) ? 'dismissed' : 'standing',
  )
  const unreadHead = await unreadHeadOf(ref)
  const isStanding = latest && !unreadHead && (await hasStandingVerdict(ref, latest.headSha))
  return buildMergeBrief({
    pr: nameOfPull(ref),
    unreadHead,
    isReplaced: !isStanding,
    place: await getStackPlace(ref),
    reviews,
    findings: standing,
    dismissed,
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
