import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { whiskersIssuesQuery, whiskersPullRequestsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { issueRow, pullRow } from '../../../shared/console-fixtures'
import { ISSUE_RESULTS } from '../constants'
import { searchTrouble } from '../utils'
import { usePaletteSearch } from './use-palette-search'

const { queryKey: issuesKey } = whiskersIssuesQuery({
  status: 'all',
  sort: 'last_seen',
  q: 'checkout',
  limit: ISSUE_RESULTS,
})
const { queryKey: pullsKey } = whiskersPullRequestsQuery({ state: 'all', q: 'checkout' })

function Probe() {
  const { commands, ...rest } = usePaletteSearch('checkout')
  return <output>{JSON.stringify({ ...rest, found: commands.map(({ label }) => label) })}</output>
}

async function searchWith(seed: (queryClient: QueryClient) => void) {
  const html = await renderPage(<Probe />, { seed })
  return JSON.parse(html.replace(/<[^>]*>/g, '').replaceAll('&quot;', '"'))
}

const page = (pages: unknown[]) => ({ pages, pageParams: [null] }) as never

const found = (queryClient: QueryClient, issues: string[], pulls: string[]) => {
  queryClient.setQueryData(
    issuesKey,
    page([{ issues: issues.map((title) => issueRow({ title })), nextCursor: null, total: 1 }]),
  )
  queryClient.setQueryData(
    pullsKey,
    page([
      {
        pullRequests: pulls.map((title) => pullRow({ title })),
        nextCursor: null,
        total: 1,
        counts: { open: 1, merged: 0, closed: 0 },
      },
    ]),
  )
}

describe('usePaletteSearch', () => {
  test('until both have answered it is searching, and nobody has said that nothing matches', async () => {
    expect(await searchWith(() => {})).toEqual({ isSearching: true, failed: [], found: [] })
  })

  test('finds issues and pull requests', async () => {
    const search = await searchWith((queryClient) =>
      found(queryClient, ['Checkout fails'], ['Retry the checkout']),
    )
    expect(search).toEqual({
      isSearching: false,
      failed: [],
      found: ['Checkout fails', 'Retry the checkout'],
    })
  })

  test('a worker that does not answer has not found nothing', async () => {
    const search = await searchWith((queryClient) => {
      failRead(queryClient, issuesKey)
      failRead(queryClient, pullsKey)
    })
    expect(search).toEqual({ isSearching: false, failed: ['issues', 'pull requests'], found: [] })
  })
})

describe('searchTrouble', () => {
  test('says what was not searched, and why', () => {
    expect(searchTrouble([], null)).toBeNull()
    expect(searchTrouble(['issues', 'pull requests'], 'unreachable')).toBe(
      'Issues and pull requests were not searched: Whiskers is not answering.',
    )
    expect(searchTrouble(['issues'], null)).toBe(
      'Issues were not searched: the server did not answer.',
    )
  })
})
