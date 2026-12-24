import { AgentMergeBodySchema, AgentReplyBodySchema } from '@code-whiskers/whiskers-domain'
import {
  hasGithubApp,
  loopReadiness,
  mergePullRequest,
  postAgentReply,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const loopRoutes = new Elysia({ name: 'internal-loop', prefix: '/internal' })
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
