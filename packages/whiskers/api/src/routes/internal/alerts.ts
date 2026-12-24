import { AlertPreviewBodySchema } from '@code-whiskers/whiskers-domain'
import { getRuleProjects, previewCondition } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const alertRoutes = new Elysia({ name: 'internal-alerts', prefix: '/internal' })
  // (￣～￣) how often a draft alert rule would have fired over the last week
  .post('/alerts/preview', { body: AlertPreviewBodySchema }, async ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return previewCondition(body)
  })
  // (ノ°▽°)ノ an organization just connected; which projects already here get a default rule?
  .get('/alerts/projects', ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return getRuleProjects()
  })
