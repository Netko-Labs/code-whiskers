import { expect, test } from 'bun:test'
import { MAX_SCOPED_PROJECTS } from '@code-whiskers/whiskers-domain'
import { fakeService } from './support/service'

const asked: Array<{ projectIds?: string[]; owner?: string }> = []

await fakeService({
  getOverview: async (scope: (typeof asked)[number]) => {
    asked.push(scope)
    return {}
  },
})

const { insightRoutes } = await import('../src/routes/insights')

const get = (search: string) =>
  insightRoutes.handle(new Request(`http://whiskers.test/v1/overview?${search}`))

const ids = (count: number) => Array.from({ length: count }, (_, i) => `${4_510_000_000_000 + i}`)

test('an organization of many projects is read whole', async () => {
  const projectIds = ids(MAX_SCOPED_PROJECTS)
  expect((await get(`projectId=${projectIds.join(',')}&owner=acme`)).status).toBe(200)
  expect(asked.at(-1)).toMatchObject({ projectIds, owner: 'acme' })
})

test('more than one read covers is refused, never answered for some of them', async () => {
  const before = asked.length
  const response = await get(`projectId=${ids(MAX_SCOPED_PROJECTS + 1).join(',')}`)
  expect(response.status).toBe(422)
  expect(asked).toHaveLength(before)
})
