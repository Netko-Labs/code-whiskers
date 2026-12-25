import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  INTERRUPTED_PREFIX,
  pullRequestTable,
  type Review,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc, eq } from 'drizzle-orm'
import {
  admitReview,
  dropOutdatedReviews,
  type PullRequestFacts,
  recordPullRequest,
  restartReview,
  supersedeOutdatedReview,
} from '../src/mutations'
import {
  countReviews,
  countReviewsOf,
  getLoopHistory,
  getNewestAttempt,
  getOpenPullRequestsOn,
  getPreviousReview,
  getPullRequestContract,
  getPullRequestReviews,
  getReviewRound,
  getStandingReview,
  hasFailedBefore,
  hasReviewToReplace,
  isOvertaken,
  isReviewedBase,
  isReviewRunning,
  isWholeReadOwed,
} from '../src/queries'
import { isSamePull } from '../src/shared/review-state'
import { insertReview } from './support/reviews'

const HEAD = 'a'.repeat(40)
const OURS = { owner: 'acme', repo: 'shop', prNumber: 41 }
const REPOSITORY_ID = 901
/**
 * Each shares all but one of what a pull request is known by, and the commit too. In that one it
 * comes before ours, so a lookup that forgets it finds theirs.
 */
const NEIGHBOURS = [
  { ...OURS, owner: 'abacus', repositoryId: 902 },
  { ...OURS, repo: 'docs', repositoryId: 903 },
  { ...OURS, prNumber: 40, repositoryId: REPOSITORY_ID },
]
/** Later than what the worker dates itself. */
const START = Math.ceil(Date.now() / 60_000) * 60_000 + 3_600_000
const at = (minute: number) => new Date(START + minute * 60_000)

const review = (row: Partial<typeof reviewTable.$inferInsert>): Promise<Review> =>
  insertReview({ ...OURS, repositoryId: REPOSITORY_ID, headSha: HEAD, ...row })

const facts = {
  owner: OURS.owner,
  repo: OURS.repo,
  number: OURS.prNumber,
  repositoryId: REPOSITORY_ID,
  installationId: 7,
  state: 'open',
  isDraft: false,
  title: 'Count money in cents',
  author: 'ana',
  headRef: 'cents',
  headSha: HEAD,
  baseRef: 'main',
  stackNumber: null,
  stackPosition: null,
  openedAt: at(0),
  closedAt: null,
  mergedAt: null,
  updatedAt: at(1),
} satisfies PullRequestFacts

const addPull = (patch: Partial<PullRequestFacts> = {}) =>
  db.insert(pullRequestTable).values({ ...facts, syncedAt: facts.updatedAt, ...patch })

/** Everything they went through is later than what we did, and says something else. */
async function addNeighbours(): Promise<void> {
  for (const { prNumber, ...repository } of NEIGHBOURS) {
    const its = { ...repository, prNumber, baseRef: 'release' }
    const closed = { state: 'closed', baseRef: 'release', updatedAt: at(30) } as const
    await addPull({ ...repository, number: prNumber, ...closed })
    const said = { verdict: 'approve', loopVerdict: 'mergeable', round: 7 } as const
    await review({ ...its, status: 'completed', ...said, createdAt: at(20), completedAt: at(21) })
    await review({ ...its, status: 'failed', createdAt: at(22), completedAt: at(23) })
    const summary = `${INTERRUPTED_PREFIX}.`
    for (const minute of [24, 25]) {
      await review({ ...its, status: 'superseded', summary, createdAt: at(minute) })
    }
    await review({ ...its, status: 'pending', diffScope: 'full', createdAt: at(26) })
  }
}

beforeEach(() => emptyTestDatabase(db))

describe('what is known of a pull request', () => {
  const answersAbout = async (own: Review) => {
    const { owner, repo, prNumber } = OURS
    const later = at(59)
    return {
      history: await getLoopHistory(owner, repo, prNumber),
      newest: await getNewestAttempt(owner, repo, prNumber),
      ended: await countReviewsOf(OURS, HEAD, ['failed', 'completed']),
      previous: await getPreviousReview(owner, repo, prNumber, later),
      reviewed: await countReviews(owner, repo, prNumber, later),
      round: await getReviewRound(owner, repo, prNumber, later),
      contract: await getPullRequestContract(owner, repo, prNumber, HEAD),
      timeline: await getPullRequestReviews(own.id),
      standing: await getStandingReview(OURS, HEAD),
      isOnMain: await isReviewedBase(OURS, HEAD, 'main'),
      isRunning: await isReviewRunning(OURS),
      isReplaceable: await hasReviewToReplace(OURS),
      isWholeOwed: await isWholeReadOwed(own),
      hasFailed: await hasFailedBefore(own),
      isOvertaken: await isOvertaken(own),
    }
  }

  test.each([
    ['with a verdict', { status: 'completed', verdict: 'request_changes', round: 1 } as const],
    ['that was never read', { status: 'superseded' } as const],
  ])('%s is the same whatever is known of others', async (_, state) => {
    await addPull()
    const own = await review({ ...state, createdAt: at(1), completedAt: at(2) })
    const alone = await answersAbout(own)
    await addNeighbours()
    expect(await answersAbout(own)).toEqual(alone)
  })
})

test('a commit is the head of the open pull requests of its own repository', async () => {
  await addPull()
  for (const { prNumber, ...repository } of NEIGHBOURS) {
    await addPull({ ...repository, number: prNumber })
  }
  await addPull({ number: 39, state: 'merged' })
  await addPull({ number: 38, headSha: 'b'.repeat(40) })
  expect((await getOpenPullRequestsOn(OURS, HEAD)).toSorted()).toEqual([40, 41])
})

describe('what happens to a pull request', () => {
  const others = async () => {
    const pulls = await db.select().from(pullRequestTable).orderBy(asc(pullRequestTable.id))
    const reviews = await db.select().from(reviewTable).orderBy(asc(reviewTable.id))
    return {
      pulls: pulls.filter((pull) => !isSamePull({ ...pull, prNumber: pull.number }, OURS)),
      reviews: reviews.filter((one) => !isSamePull(one, OURS)),
    }
  }
  const names = async () =>
    (await others()).pulls.map(({ owner, repo, number }) => `${owner}/${repo}#${number}`).toSorted()

  beforeEach(async () => {
    await addNeighbours()
    // From before the id of a repository was kept.
    await review({ owner: 'abacus', repositoryId: null, status: 'completed' })
    await review({ repo: 'docs', repositoryId: null, status: 'completed' })
    await addPull()
  })

  test('leaves the others as they are, and they do not speak for it', async () => {
    const before = await others()
    expect(
      await recordPullRequest({ ...facts, baseRef: 'release', updatedAt: at(5) }),
    ).toMatchObject({
      pull: { owner: 'acme', repo: 'shop', number: 41, baseRef: 'release' },
      isNewBase: true,
      replacement: null,
    })
    const admission = await admitReview({ ...OURS, repositoryId: REPOSITORY_ID, headSha: HEAD })
    if (admission.outcome !== 'admitted') throw new Error(admission.outcome)
    expect(await dropOutdatedReviews(OURS)).toEqual([])

    const { review: own } = admission
    await db.update(reviewTable).set({ status: 'running' }).where(eq(reviewTable.id, own.id))
    expect(await supersedeOutdatedReview(own.id, {})).toBeUndefined()
    expect(await restartReview(own, 2)).toBe('restarted')
    expect((await getNewestAttempt('acme', 'shop', 41)).attempt?.status).toBe('pending')
    expect(await others()).toEqual(before)
  })

  test('takes others along to a new name only when they are of its repository', async () => {
    // Already known under the new name; and somebody else has a repository called that.
    await addPull({ repo: 'store', updatedAt: at(39) })
    await addPull({ owner: 'abacus', repo: 'store', number: 40, repositoryId: 904 })
    await recordPullRequest({ ...facts, repo: 'store', updatedAt: at(40) })
    expect(await names()).toEqual([
      'abacus/shop#41',
      'abacus/store#40',
      'acme/docs#41',
      'acme/store#40',
      'acme/store#41',
    ])
  })
})
