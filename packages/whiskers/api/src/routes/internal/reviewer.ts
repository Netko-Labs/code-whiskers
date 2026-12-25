import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import {
  githubProblems,
  limitsReport,
  reviewerOrigins,
  reviewerReport,
  testReviewer,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const reviewerRoutes = new Elysia({ name: 'internal-reviewer', prefix: '/internal' })
  // (・ω・) who reviews, checks and answers mentions here, who set each value, which keys are there,
  // and what keeps GitHub away
  .get('/reviewer', async ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return {
      ...(await reviewerReport()),
      botHandle: whiskersEnvConfig.github.botHandle,
      github: githubProblems(),
      origins: await reviewerOrigins(),
      limits: await limitsReport(),
    }
  })
  // (｀・ω・´) one tiny answer from each of them, to prove its key and model work
  .post('/reviewer/test', async ({ request, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    return testReviewer()
  })
