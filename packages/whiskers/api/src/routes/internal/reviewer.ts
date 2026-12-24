import { reviewProvider, testReviewer } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const reviewerRoutes = new Elysia({ name: 'internal-reviewer', prefix: '/internal' })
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
