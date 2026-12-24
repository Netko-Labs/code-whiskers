import { timingSafeEqual } from 'node:crypto'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  AgentMergeBodySchema,
  AgentReplyBodySchema,
  AlertPreviewBodySchema,
  GithubAccessQuerySchema,
  IssueLifecycleBodySchema,
} from '@code-whiskers/whiskers-domain'
import {
  githubAccessFor,
  hasGithubApp,
  loopReadiness,
  mergePullRequest,
  postAgentReply,
  previewCondition,
  reviewProvider,
  setIssueLifecycle,
  testReviewer,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'

/** Studio → whiskers. Not forwarded publicly, and still token-checked in case that changes. */
function authorized(header: string | null): boolean {
  const expected = whiskersEnvConfig.app.internalToken
  if (!expected) return false
  const provided = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : ''
  if (provided.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
}

export const internalRoutes = new Elysia({ name: 'internal', prefix: '/internal' })
  // (・_・ヾ may this PR merge now: verdict on the current head, and everyone else's CI
  .get('/loop/readiness', async ({ request, query, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    const match = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(typeof query.pr === 'string' ? query.pr : '')
    if (!match?.[1] || !match[2] || !match[3]) {
      set.status = 400
      return { error: 'pr must be owner/repo#number' }
    }
    const readiness = await loopReadiness({
      owner: match[1],
      repo: match[2],
      prNumber: Number(match[3]),
    })
    if (!readiness) set.status = 404
    return readiness ?? { error: 'no completed review of that pull request' }
  })
  // (ง •̀_•́)ง a coding agent answers a finding over studio's MCP; the PR thread keeps it
  .post('/loop/reply', { body: AgentReplyBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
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
  // (・ω・)ノ what a GitHub account can reach through this App
  .get('/github/access', async ({ request, query, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    const { data: asked } = GithubAccessQuerySchema.safeParse(query)
    if (!asked) {
      set.status = 400
      return { error: 'account must be a GitHub account id' }
    }
    if (!hasGithubApp()) {
      set.status = 501
      return { error: 'this worker runs without GitHub App credentials' }
    }
    return githubAccessFor(asked.account, { isFresh: asked.fresh })
  })
  // (￣ー￣)ゞ a human resolved or archived issues in studio; mirror it so ingest can act on it
  .post('/issues/lifecycle', { body: IssueLifecycleBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return { issues: await setIssueLifecycle(body) }
  })
  // (￣～￣) how often a draft alert rule would have fired over the last week
  .post('/alerts/preview', { body: AlertPreviewBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return previewCondition(body)
  })
  // (・ω・) which reviewer this worker runs and whether its credential is there — never its value
  .get('/reviewer', async ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return (await reviewProvider(true)).status()
  })
  // (｀・ω・´) one tiny structured review through it, to prove the credential and model answer
  .post('/reviewer/test', async ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return testReviewer()
  })
