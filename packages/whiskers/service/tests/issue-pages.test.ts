import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  ISSUE_SORTS,
  type IssueListQuery,
  IssueListQuerySchema,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { ingestEvent, insertProject } from '../src/mutations'
import { getIssues } from '../src/queries'

const PROJECT = '41'
const TITLES = ['a', 'b', 'c', 'd', 'e']

const page = (sort: IssueListQuery['sort'], cursor?: string) =>
  getIssues({ query: IssueListQuerySchema.parse({ sort, limit: '2', cursor }) })

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: PROJECT, name: 'web', publicKey: 'k'.repeat(32) })
  // All but one happened once, and nobody is known to have met any of them.
  for (const message of [...TITLES, 'c']) await ingestEvent(PROJECT, { message })
})

test.each([...ISSUE_SORTS])('by %s, the pages show every issue once', async (sort) => {
  const seen: string[] = []
  let cursor: string | undefined
  do {
    const found = await page(sort, cursor)
    seen.push(...(found?.issues.map(({ title }) => title) ?? []))
    cursor = found?.nextCursor ?? undefined
  } while (cursor)
  expect(seen.sort()).toEqual(TITLES)
})

test('a page of one order does not go on in another', async () => {
  const [byDate, byCount] = [await page('last_seen'), await page('events')]
  expect(await page('events', byDate?.nextCursor ?? '')).toBeNull()
  expect(await page('last_seen', byCount?.nextCursor ?? '')).toBeNull()
})
