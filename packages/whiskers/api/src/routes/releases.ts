import {
  MAX_RELEASE_PAGE,
  ReleaseDeploysQuerySchema,
  ReleaseDetailQuerySchema,
  ReleaseIssuesQuerySchema,
  ReleaseListQuerySchema,
} from '@code-whiskers/whiskers-domain'
import {
  getRelease,
  getReleaseDeploys,
  getReleaseIssues,
  getReleases,
  getSuspectCommits,
} from '@code-whiskers/whiskers-service'
import { Elysia } from 'elysia'
import { projectIdsOf } from '../shared'

const NO_RELEASE = { error: 'no such release' }
const FOREIGN_CURSOR = { error: 'unknown cursor' }

/** Releases, their commits and deploys, for a reader. Deploys are written through `/api`. */
export const releaseRoutes = new Elysia({ name: 'releases', prefix: '/v1' })
  // (ﾉ≧∀≦)ﾉ what each release brought in, where it runs, what went into it
  .get('/releases', { query: ReleaseListQuerySchema }, async ({ query, status }) => {
    const { projectId, limit, ...filters } = query
    const page = await getReleases({
      projectIds: projectIdsOf(projectId),
      query: { ...filters, limit: limit ?? MAX_RELEASE_PAGE },
    })
    if (!page) return status(400, FOREIGN_CURSOR)
    return limit === undefined ? page.releases : page
  })
  // (ﾉ≧∀≦)ﾉ one release; versions travel in the query, they may hold `/` or `@`
  .get('/releases/detail', { query: ReleaseDetailQuerySchema }, async ({ query, status }) => {
    const detail = await getRelease(query)
    return detail ?? status(404, NO_RELEASE)
  })
  // (・_・ヾ the rest of what it broke, brought back or fixed
  .get('/releases/issues', { query: ReleaseIssuesQuerySchema }, async ({ query, status }) => {
    const page = await getReleaseIssues(query)
    if (page === undefined) return status(404, NO_RELEASE)
    return page ?? status(400, FOREIGN_CURSOR)
  })
  // (・_・ヾ the rest of its deploys
  .get('/releases/deploys', { query: ReleaseDeploysQuerySchema }, async ({ query, status }) => {
    const page = await getReleaseDeploys(query)
    if (page === undefined) return status(404, NO_RELEASE)
    return page ?? status(400, FOREIGN_CURSOR)
  })
  // (・_・ヾ commits of the issue's first release that touched its stack
  .get('/issues/:issueId/suspect-commits', async ({ params, status }) => {
    const suspects = await getSuspectCommits(params.issueId)
    return suspects ?? status(404, { error: 'no such issue' })
  })
