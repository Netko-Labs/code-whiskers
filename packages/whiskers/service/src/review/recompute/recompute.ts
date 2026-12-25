import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { alertOnRevisedReview } from '../../alerts'
import { reviseReview } from '../../mutations'
import { getLoopHistory, getStandingReview, isReviewRunning } from '../../queries'
import { announce } from '../../realtime'
import { busyWith } from '../../shared/busy'
import { httpStatusOf } from '../../shared/errors'
import { createTurns } from '../../shared/turns'
import { publishMergeBrief } from '../brief-publish'
import { fetchPrHead, keyOfPull, type PrHead, type PrRef } from '../github'
import { findingRows } from '../loop'
import { followConsole, tellVerdict } from './tell'
import type { Recomputed, RecomputeObstacle, WeighedRound } from './types'
import { weighNow } from './weigh'

const logger = createLogger('whiskers-review')
const inTurn = createTurns()

async function headNow(ref: PrRef): Promise<PrHead | 'closed' | 'unreachable'> {
  try {
    const head = await fetchPrHead(ref)
    return head.state === 'open' ? head : 'closed'
  } catch (error) {
    // It went with its repository, or the App may no longer see it: nobody is left to tell.
    if (httpStatusOf(error) === 404) return 'closed'
    logger.warn({ ...ref, err: error }, 'pull request not readable, so a decision is not applied')
    return 'unreachable'
  }
}

/**
 * A push, a review or a merge since makes this round old news, and nothing here corrects it. Nor
 * does it once the commit was to be read again: with a new base branch it is another diff.
 */
async function obstacleTo(ref: PrRef, review: Review): Promise<RecomputeObstacle | null> {
  if (await isReviewRunning(ref)) return 'running'
  const head = await headNow(ref)
  if (typeof head === 'string') return head
  if (head.sha !== review.headSha) return 'moved'
  const standing = await getStandingReview(ref, review.headSha)
  if (!standing) return 'replaced'
  // Another one ended since the rounds were read, and is weighed at the next try.
  return standing.id === review.id ? null : 'running'
}

/** Whether a review that began since has the word: it reads what was decided itself. */
async function isOvertaken(ref: PrRef, review: Review): Promise<boolean> {
  if (await isReviewRunning(ref)) return true
  return (await getStandingReview(ref, review.headSha))?.id !== review.id
}

/** With an obstacle the row stays as it is, so that all of it is told again. */
async function tellAndKeep(
  ref: PrRef,
  review: Review,
  weighed: WeighedRound,
): Promise<boolean | RecomputeObstacle> {
  const { contract, report, answered, reopened, dismissed, isChanged } = weighed
  let isNews: boolean
  try {
    isNews = await tellVerdict(ref, review, weighed)
  } catch (error) {
    logger.warn({ ...ref, err: error }, 'decision not told to GitHub')
    return 'unreachable'
  }
  if (isChanged) {
    // Telling takes seconds. Taken off this round now, the next would name it a second time.
    if (await isOvertaken(ref, review)) return 'running'
    await reviseReview(review.id, {
      verdict: report.review.verdict,
      loopVerdict: contract.verdict,
      fixedSinceLastRound: contract.fixed_since_last_round,
      withdrawnSinceLastRound: contract.withdrawn_since_last_round,
      removed: answered.map(({ id }) => id),
      added: findingRows(review.id, [...reopened, ...dismissed]),
    })
  }
  return isNews
}

/**
 * Reads the row of a verdict while no decision is half told. The check turns green first and the row
 * follows seconds later: Octokit spaces what the bot writes, and its own review comes in between.
 */
export async function betweenDecisions<T>(ref: PrRef, read: () => Promise<T>): Promise<T> {
  return await inTurn(keyOfPull(ref), read)
}

/**
 * Brings a pull request's last review, and all GitHub shows of it, in line with what people decided
 * since, without a model. Safe to run again: what already says so stays.
 */
export async function recomputeReview(ref: PrRef): Promise<Recomputed> {
  // Before the rounds are read: the first one is not among them until its verdict is out.
  if (await isReviewRunning(ref)) return { state: 'running' }
  const history = await getLoopHistory(ref.owner, ref.repo, ref.prNumber)
  const review = history.reviews.at(-1)
  if (!review) return { state: 'no_review' }
  const obstacle = await obstacleTo(ref, review)
  if (obstacle) return { state: obstacle }

  const weighed = await weighNow(ref, review, history)
  if (!weighed) return { state: 'unreachable' }

  // Asking around took a moment, and a review that started meanwhile has the later word.
  const latest = await obstacleTo(ref, review)
  if (latest) return { state: latest }
  const isNews = await inTurn(keyOfPull(ref), () => tellAndKeep(ref, review, weighed))
  if (typeof isNews === 'string') return { state: isNews }
  const { contract, answered, reopened, isChanged } = weighed
  if (isChanged) {
    if (contract.verdict !== review.loopVerdict) void busyWith(alertOnRevisedReview(review.id))
  } else if (isNews) {
    // One blocker of several was dismissed: the review stays as it is, the lists count one less.
    announce('reviews')
  }
  await followConsole(ref, weighed.threads)
  await publishMergeBrief(ref)
  if (!isChanged && !isNews) return { state: 'unchanged', contract }
  logger.info(
    {
      ...ref,
      reviewId: review.id,
      verdict: contract.verdict,
      blockers: contract.blockers.length,
      answered: answered.length,
      reopened: reopened.length,
    },
    'verdict recomputed after a decision',
  )
  return { state: 'updated', contract }
}
