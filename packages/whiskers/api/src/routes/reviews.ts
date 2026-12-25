import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  LoopContractQuerySchema,
  PullRequestListQuerySchema,
  PullRequestParamSchema,
  ReviewIdParamSchema,
  ReviewRerunSchema,
  ReviewStatusesSchema,
} from '@code-whiskers/whiskers-domain'
import {
  getLastReviews,
  getPullRequestContract,
  getPullRequestReviews,
  getPullRequests,
  getReview,
  getReviews,
  hasStandingVerdict,
  mergeBriefOf,
  requestReview,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'

// A console says a review is running after any 200, and shows the `error` of anything else.
const REFUSED_WITH = { running: 409, paused: 409, closed: 409, unreachable: 503 } as const

const inStatuses = <R extends { status: string }>(reviews: R[], statuses: string[]): R[] =>
  reviews.filter(({ status }) => statuses.includes(status))

export const reviewRoutes = new Elysia({ name: 'reviews', prefix: '/v1' })
  // (ง'̀-'́)ง run the review again on the pull request's current head
  .post('/reviews/rerun', { body: ReviewRerunSchema }, async ({ body, status }) => {
    const request = await requestReview(body)
    return request.state === 'started'
      ? { queued: true, ...request }
      : status(REFUSED_WITH[request.state], { error: request.message, ...request })
  })
  // ( ˘▽˘)っ♨ one entry per pull request, the most recently active first
  .get('/pull-requests', { query: PullRequestListQuerySchema }, ({ query }) =>
    getPullRequests(query),
  )
  // (=^･ω･^=) every repository the cat has been to, with its last review
  .get('/repositories', { query: ReviewStatusesSchema }, ({ query }) =>
    getLastReviews(query.status),
  )
  // ʕ•ᴥ•ʔ every review the cat has done
  .get('/reviews', { query: ReviewStatusesSchema }, async ({ query }) =>
    inStatuses(await getReviews(), query.status),
  )
  // (•̀ᴗ•́)و what the latest review of a PR asks of whoever is fixing it
  .get(
    '/reviews/pr/:owner/:repo/:number',
    { params: PullRequestParamSchema, query: LoopContractQuerySchema },
    async ({ params: { owner, repo, number }, query, status }) => {
      const contract = await getPullRequestContract(owner, repo, number, query.sha)
      if (!contract) return status(404, { error: 'no completed review of that pull request' })
      const isStanding = await hasStandingVerdict({ owner, repo, prNumber: number }, contract.head)
      const { botHandle } = whiskersEnvConfig.github
      return { ...contract, is_replaced: !isStanding, bot_handle: botHandle }
    },
  )
  // (｀・ω・´) the card a human reads before merging
  .get(
    '/reviews/pr/:owner/:repo/:number/brief',
    { params: PullRequestParamSchema },
    async ({ params, status }) => {
      const brief = await mergeBriefOf({
        owner: params.owner,
        repo: params.repo,
        prNumber: params.number,
      })
      return brief ?? status(404, { error: 'no completed review of that pull request' })
    },
  )
  // (=^･ω･^=) one review with its findings
  .get('/reviews/:reviewId', async ({ params, set }) => {
    const result = await getReview(params.reviewId)
    if (!result) {
      set.status = 404
      return { error: 'not found' }
    }
    // The worker keeps the first two for itself, and the second is as long as the list of changed
    // files. What was answered stands beside the findings.
    const {
      isAsked: _isAsked,
      readChange: _readChange,
      answered: _answered,
      ...review
    } = result.review
    return { ...result, review }
  })
  // (=^･ω･^=)ﾉ every reviewed push of that review's pull request, with all their findings
  .get(
    '/reviews/:reviewId/pull-request',
    { params: ReviewIdParamSchema, query: ReviewStatusesSchema },
    async ({ params, query, set }) => {
      const result = await getPullRequestReviews(params.reviewId)
      if (!result) {
        set.status = 404
        return { error: 'not found' }
      }
      const { botHandle } = whiskersEnvConfig.github
      return { ...result, pushes: inStatuses(result.pushes, query.status), botHandle }
    },
  )
