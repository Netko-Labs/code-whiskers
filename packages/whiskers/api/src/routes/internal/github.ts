import { GithubAccessQuerySchema, RenamedAccountsBodySchema } from '@code-whiskers/whiskers-domain'
import { appProblem, githubAccessFor, lookSoonAt } from '@code-whiskers/whiskers-service'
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
    try {
      const access = await githubAccessFor(asked.account, { isFresh: asked.fresh })
      if (access) return access
      set.status = 501
      return { error: appProblem() }
    } catch (failure) {
      const error = appProblem()
      if (!error) throw failure
      set.status = 502
      return { error }
    }
  })
  // ( ´ ▽ ` )ﾉ studio's sync came upon names it did not know in these accounts
  .post('/repositories/renamed', { body: RenamedAccountsBodySchema }, ({ request, body, set }) => {
    if (!authorized(request.headers.get('authorization'))) {
      set.status = 401
      return { error: 'unauthorized' }
    }
    for (const account of body.accounts) lookSoonAt(account)
    return { ok: true }
  })
