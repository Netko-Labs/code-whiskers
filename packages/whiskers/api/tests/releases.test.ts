import { describe, expect, mock, test } from 'bun:test'
import type { ReleaseIssuesQuery } from '@code-whiskers/whiskers-domain'

const PAGE = { releases: [{ id: 'r1' }], nextCursor: 'next', total: 140, environments: ['prod'] }
const asked: Array<{ projectIds?: string[]; query: Record<string, unknown> }> = []

// Bun keeps a module mock for the rest of the process: spread the real module.
const realService = await import('@code-whiskers/whiskers-service')
mock.module('@code-whiskers/whiskers-service', () => ({
  ...realService,
  getReleases: async (filter: (typeof asked)[number]) => {
    asked.push(filter)
    return filter.query.cursor === 'foreign' ? null : PAGE
  },
  getReleaseIssues: async ({ version, cursor }: ReleaseIssuesQuery) => {
    if (version === 'gone') return undefined
    return cursor === 'foreign' ? null : { issues: [], nextCursor: null, total: 0 }
  },
}))

const { releaseRoutes } = await import('../src/routes/releases')

const get = (path: string) => releaseRoutes.handle(new Request(`http://whiskers.test${path}`))

describe('GET /v1/releases', () => {
  test('without a limit it is the plain array an open tab from before paging reads', async () => {
    const response = await get('/v1/releases?projectId=web,api')
    expect(await response.json()).toEqual(PAGE.releases)
    expect(asked.at(-1)).toEqual({ projectIds: ['web', 'api'], query: { limit: 100 } })
  })

  test('with a limit it is a page that says how many there are and how to go on', async () => {
    const response = await get('/v1/releases?limit=25&q=web%40&environment=prod,dev&open=true')
    expect(await response.json()).toEqual(PAGE)
    expect(asked.at(-1)?.query).toEqual({
      limit: 25,
      q: 'web@',
      environment: 'prod,dev',
      open: 'true',
    })
  })

  test('a foreign cursor and an oversized page are refused', async () => {
    expect((await get('/v1/releases?limit=25&cursor=foreign')).status).toBe(400)
    expect((await get('/v1/releases?limit=5000')).status).toBe(422)
  })
})

describe('GET /v1/releases/issues', () => {
  test('a release that is gone is a 404, a foreign cursor a 400, an unknown list a 422', async () => {
    const path = '/v1/releases/issues?projectId=web'
    expect((await get(`${path}&version=v1&list=new`)).status).toBe(200)
    expect((await get(`${path}&version=gone&list=new`)).status).toBe(404)
    expect((await get(`${path}&version=v1&list=new&cursor=foreign`)).status).toBe(400)
    expect((await get(`${path}&version=v1&list=everything`)).status).toBe(422)
  })
})
