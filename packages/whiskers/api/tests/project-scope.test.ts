import { expect, test } from 'bun:test'
import { MAX_SCOPE_LENGTH, MAX_SCOPED_PROJECTS } from '@code-whiskers/whiskers-domain'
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

/** Counted up from `first`, as the sequence does it. */
const ids = (count: number, first = 1) => Array.from({ length: count }, (_, at) => `${first + at}`)

test.each([
  ['the first ids', 1],
  ['the last of seven digits', 10_000_000 - MAX_SCOPED_PROJECTS],
])('an organization of many projects is read whole: %s', async (_, first) => {
  const projectIds = ids(MAX_SCOPED_PROJECTS, first)
  expect((await get(`projectId=${projectIds.join(',')}&owner=acme`)).status).toBe(200)
  expect(asked.at(-1)).toMatchObject({ projectIds, owner: 'acme' })
})

test('more than one read covers is refused, never answered for some of them', async () => {
  const before = asked.length
  const longIds = ids(600, 4_510_000_000_000).join(',')
  expect(longIds.length).toBeGreaterThan(MAX_SCOPE_LENGTH)
  for (const list of [ids(MAX_SCOPED_PROJECTS + 1).join(','), longIds]) {
    const answer = await get(`projectId=${list}`)
    expect(answer.status).toBe(422)
    expect(await answer.json()).toMatchObject({ detail: 'at most 1000 projects at once' })
  }
  expect(asked).toHaveLength(before)
})
