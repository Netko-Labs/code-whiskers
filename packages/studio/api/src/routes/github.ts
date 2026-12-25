import {
  GithubSyncQuerySchema,
  RepositoryIdParamSchema,
  RepositoryWatchSchema,
} from '@code-whiskers/studio-domain'
import {
  GithubUnasked,
  getOrganizationsForUser,
  getRepositoriesForUser,
  setRepositoryWatched,
  syncGithubInstallations,
} from '@code-whiskers/studio-service'
import { Elysia } from 'elysia'
import { authPlugin } from '../setup'
import { allowSlowAnswer } from '../shared'

export const githubRoutes = new Elysia({ name: 'github' })
  .use(authPlugin)
  // ʕ•ᴥ•ʔ the installations this user can see
  .get('/orgs', { auth: true }, ({ user }) => getOrganizationsForUser(user.id))
  // (=^･ω･^=) every repository under those installations
  .get('/repositories', { auth: true }, ({ user }) => getRepositoriesForUser(user.id))
  // (｡-ω-)zzz pause or resume reviews on one repository, or let agents merge there
  .patch(
    '/repositories/:id',
    { auth: true, params: RepositoryIdParamSchema, body: RepositoryWatchSchema },
    async ({ params, body, user, status }) => {
      if (!(await setRepositoryWatched(user.id, params.id, body))) {
        return status(404, 'Not found')
      }
      return { ok: true }
    },
  )
  // (◕‿◕) match GitHub again — on every console load, or `fresh` when a person asks
  .post(
    '/orgs/sync',
    { auth: true, query: GithubSyncQuerySchema },
    ({ request, query, user, status }) => {
      allowSlowAnswer(request)
      return syncGithubInstallations(user.id, { isFresh: query.fresh }).catch((error: unknown) => {
        if (error instanceof GithubUnasked) return status(424, error.message)
        throw error
      })
    },
  )
