import { GithubAccessQuerySchema } from '@code-whiskers/whiskers-domain'
import { githubAccessFor, hasGithubApp } from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { authorized } from './authorized'

export const githubRoutes = new Elysia({ name: 'internal-github', prefix: '/internal' })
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
