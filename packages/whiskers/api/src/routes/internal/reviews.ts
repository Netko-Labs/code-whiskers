import { RecomputeBodySchema } from '@code-whiskers/whiskers-domain'
import { applyConsoleDecision } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const reviewDecisionRoutes = new Elysia({ name: 'internal-reviews', prefix: '/internal' })
  // (•̀ᴗ•́) a finding was dismissed or brought back in the console; the pull request hears of it now
  .post('/reviews/recompute', { body: RecomputeBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    const pullRequests = await applyConsoleDecision(body)
    return { ok: true, queued: pullRequests.length }
  })
