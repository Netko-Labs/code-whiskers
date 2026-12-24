import {
  AgentMergeBodySchema,
  AgentReplyBodySchema,
  LoopReviewBodySchema,
  LoopStatusQuerySchema,
} from '@code-whiskers/whiskers-domain'
import {
  hasGithubApp,
  isShuttingDown,
  loopReadiness,
  loopStatus,
  mergePullRequest,
  postAgentReply,
  requestAnotherReview,
  requestReview,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { SHUTTING_DOWN } from '../../shared'
import { authorized } from './authorized'

export const loopRoutes = new Elysia({ name: 'internal-loop', prefix: '/internal' })
  // (・・?) where the newest push stands: waiting, running, failed, reviewed or never coming
  .get('/loop/status', async ({ request, query, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    const { data: asked, error } = LoopStatusQuerySchema.safeParse(query)
    if (!asked) {
      set.status = 400
      return { error: error.issues[0]?.message }
    }
    return loopStatus(asked.pr, asked.sha)
  })
  // (ง'̀-'́)ง a coding agent asks for another review, after one failed
  .post('/loop/review', { body: LoopReviewBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    const answer = await requestAnotherReview(body.pr, requestReview)
    if ('error' in answer) set.status = 409
    return answer
  })
  // (・_・ヾ may this PR merge now: verdict on the current head, and everyone else's CI
  .get('/loop/readiness', async ({ request, query, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    const { data: asked, error } = LoopStatusQuerySchema.safeParse(query)
    if (!asked) {
      set.status = 400
      return { error: error.issues[0]?.message }
    }
    const readiness = await loopReadiness(asked.pr)
    if (!readiness) {
      set.status = 404
      return { error: 'no completed review of that pull request' }
    }
    if ('error' in readiness) set.status = 502
    return readiness
  })
  // (ง •̀_•́)ง a coding agent answers a finding over studio's MCP; the PR thread keeps it
  .post('/loop/reply', { body: AgentReplyBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    // An objection would stand on the thread without the answer it was promised.
    if (isShuttingDown()) {
      set.status = 503
      return SHUTTING_DOWN
    }
    const posted = await postAgentReply(body)
    if ('error' in posted) set.status = 404
    return posted
  })
  // ٩(ˊᗜˋ)و a coding agent merges over studio's MCP, once studio cleared it; GitHub still decides
  .post('/loop/merge', { body: AgentMergeBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    if (!hasGithubApp()) {
      set.status = 501
      return { error: 'this worker runs without GitHub App credentials' }
    }
    const outcome = await mergePullRequest(body).catch((error: unknown) => ({
      error: error instanceof Error ? error.message : String(error),
    }))
    if ('error' in outcome) set.status = 409
    return outcome
  })
