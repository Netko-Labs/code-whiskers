import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import {
  organizationsQuery,
  type RecentTriageActivity,
  recentTriageActivityQuery,
} from '@/integrations/studio-api'
import {
  WHISKERS_QUERY_KEY,
  type WhiskersOverview,
  type WhiskersReview,
  whiskersOverviewQuery,
  whiskersReviewsQuery,
} from '@/integrations/whiskers'
import { failRead, failReads } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { AT, type ConsoleSeed, issueRow, reviewRow, seedConsole } from '../shared/console-fixtures'
import { resolveScope } from '../shared/console-scope'
import { OverviewView } from './overview-view'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

const decided = (scope: string, actorName: string): RecentTriageActivity => ({
  id: scope,
  scope,
  itemKind: 'review',
  itemRef: '#7',
  kind: 'done',
  actorUserId: actorName,
  actorName,
  actorImage: null,
  data: null,
  createdAt: AT,
})

const DECISIONS = [decided('acme/web', 'Ada Lovelace'), decided('acme/api', 'Teo Varga')]
const REVIEWS = [reviewRow(), reviewRow({ id: 'review-2', repo: 'api', title: 'Drop the old tax' })]

function seedFeed(queryClient: QueryClient, reviews: WhiskersReview[] = REVIEWS): void {
  queryClient.setQueryData(recentTriageActivityQuery().queryKey, DECISIONS)
  queryClient.setQueryData(whiskersReviewsQuery().queryKey, reviews)
}

const overview = async (
  lists: ConsoleSeed,
  seed: (queryClient: QueryClient) => void = seedFeed,
  search = '',
) =>
  proseOf(
    await renderPage(<OverviewView />, {
      search,
      seed: (queryClient) => {
        seedConsole(queryClient, lists)
        seed(queryClient)
      },
    }),
  )

describe('an overview that did not hear from everybody', () => {
  test('nothing answers: it says who is silent, and neither a number nor that all is well', async () => {
    const words = proseOf(await renderPage(<OverviewView />, { seed: failReads }))
    expect(words).toContain('Whiskers is not answering.')
    expect(words).not.toContain('Nothing needs you')
    expect(words).not.toMatch(/\b0\b/)
  })

  test('only the numbers of the week failed: the chart says so instead of drawing zeros', async () => {
    const isOverview = ([api, list]: readonly unknown[]) =>
      api === WHISKERS_QUERY_KEY && list === 'overview'
    const words = await overview({}, (queryClient) => {
      seedFeed(queryClient)
      failReads(queryClient, isOverview)
    })
    expect(words).toContain('Nothing needs you.')
    expect(words).toContain('The timeline did not load.')
  })

  test('the half of the activity that failed is named, over the half that did load', async () => {
    const withoutReviews = await overview({}, (queryClient) => {
      queryClient.setQueryData(recentTriageActivityQuery().queryKey, DECISIONS)
      failRead(queryClient, whiskersReviewsQuery().queryKey)
    })
    expect(withoutReviews).toContain('The latest reviews did not load.')
    expect(withoutReviews).toContain('Ada Lovelace marked done')
  })
})

test('the headline counts what waits beyond the first page, and says how much that is', async () => {
  const words = await overview({ waiting: [issueRow()], beyond: 40 })
  expect(words).toContain('41 things need you.')
  expect(words).toContain('1 new issue and 40 more issues.')
})

test('the activity of one repository is its own decisions and reviews', async () => {
  const everywhere = await overview({})
  const web = await overview({}, seedFeed, '?scope=acme/web')
  for (const other of ['Teo Varga', 'Drop the old tax']) {
    expect(everywhere).toContain(other)
    expect(web).not.toContain(other)
  }
  expect(web).toContain('Ada Lovelace')
})

function seedWeek(queryClient: QueryClient, owner: string | null, events: number): void {
  const counts = { newIssues: 0, regressions: 0, reviews: 0, failedReviews: 0 }
  const ofWeek = {
    range: '7d',
    offset: new Date().getTimezoneOffset(),
    projectIds: owner ? [] : undefined,
    owner,
  } as const
  queryClient.setQueryData(whiskersOverviewQuery(ofWeek).queryKey, {
    range: '7d',
    stepMs: 60 * 60 * 1000,
    series: [{ ...counts, events, bucket: AT }],
    totals: { ...counts, events, unresolved: 0 },
  } satisfies WhiskersOverview)
}

test('the numbers of the week are those of the organization that is picked', async () => {
  const week = (search: string) =>
    overview(
      { scope: resolveScope(null, [], search ? 'acme' : null) },
      (queryClient) => {
        seedFeed(queryClient)
        seedWeek(queryClient, null, 1_240)
        seedWeek(queryClient, 'acme', 310)
      },
      search,
    )
  expect(await week('')).toContain('1,240')
  expect(await week('?org=acme')).toContain('310')
})

test('that no rule is armed is only said to who would see one', async () => {
  const weekFor = (member: string) =>
    overview(
      { scope: resolveScope(null, [], 'acme') },
      (queryClient) => {
        seedFeed(queryClient)
        seedWeek(queryClient, 'acme', 310)
        queryClient.setQueryData(organizationsQuery().queryKey, [{ login: member } as never])
      },
      '?org=acme',
    )
  expect(await weekFor('acme')).toContain('no rule armed')
  const words = await weekFor('hooli')
  expect(words).toContain('— alerts')
  expect(words).not.toContain('no rule armed')
})
