import { expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { recentTriageActivityQuery } from '@/integrations/studio-api'
import { whiskersIssuesQuery, whiskersReviewsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage, wordsOf } from '@/shared/render-page'
import { issueRow } from '../../../shared/console-fixtures'
import { useActivityFeed } from './use-activity-feed'

const id = '6762076c-880a-40ba-ac33-2830f16207d5'
const { queryKey: titles } = whiskersIssuesQuery({
  status: 'all',
  sort: 'last_seen',
  ids: [id],
  limit: 1,
})

function Probe() {
  const { isLoading, entries } = useActivityFeed()
  return isLoading ? 'loading' : entries.map(({ subject }) => subject).join()
}

const feedWith = async (seed: (queryClient: QueryClient) => void = () => {}) =>
  wordsOf(
    await renderPage(<Probe />, {
      seed: (queryClient) => {
        queryClient.setQueryData(whiskersReviewsQuery().queryKey, [])
        queryClient.setQueryData(recentTriageActivityQuery().queryKey, [
          { id: 'a', scope: 'project:1', itemKind: 'issue', itemRef: id, kind: 'resolved' },
        ] as never)
        seed(queryClient)
      },
    }),
  )

test('waits for the names of the issues, and goes on without them when nobody answers', async () => {
  expect(await feedWith()).toBe('loading')
  expect(await feedWith((queryClient) => failRead(queryClient, titles))).toBe('An issue')
  const page = { issues: [issueRow({ id, title: 'Checkout fails' })], nextCursor: null, total: 1 }
  expect(
    await feedWith((queryClient) =>
      queryClient.setQueryData(titles, { pages: [page], pageParams: [null] }),
    ),
  ).toBe('Checkout fails')
})
