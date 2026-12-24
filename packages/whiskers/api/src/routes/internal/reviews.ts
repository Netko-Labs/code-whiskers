import { RecomputeBodySchema } from '@code-whiskers/whiskers-domain'
import { applyConsoleDecision, isShuttingDown } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { SHUTTING_DOWN } from '../../shared'
import { authorized } from './authorized'

export const reviewDecisionRoutes = new Elysia({ name: 'internal-reviews', prefix: '/internal' })
  // (•̀ᴗ•́) a finding was dismissed or brought back in the console; the pull request hears of it now
  .post('/reviews/recompute', { body: RecomputeBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    // Studio tells it once more, and the next worker has the time to go through the pull requests.
    if (isShuttingDown()) {
      set.status = 503
      return SHUTTING_DOWN
    }
    const pullRequests = await applyConsoleDecision(body)
    return { ok: true, queued: pullRequests.length }
  })
