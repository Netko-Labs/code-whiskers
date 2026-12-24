import { reviewerReport, testReviewer } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const reviewerRoutes = new Elysia({ name: 'internal-reviewer', prefix: '/internal' })
  // (・ω・) who reviews, checks and answers mentions here, and which keys are there — never a value
  .get('/reviewer', async ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return reviewerReport()
  })
  // (｀・ω・´) one tiny answer from each of them, to prove its key and model work
  .post('/reviewer/test', async ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return testReviewer()
  })
