import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { whiskersIssuesQuery, whiskersPullRequestsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { issueRow, pullRow } from '../../../shared/console-fixtures'
import { ISSUE_RESULTS } from '../constants'
import { searchTrouble } from '../utils'
import { usePaletteSearch } from './use-palette-search'

const issuesKey = (q = 'checkout') =>
  whiskersIssuesQuery({ status: 'all', sort: 'last_seen', q, limit: ISSUE_RESULTS }).queryKey
const pullsKey = (q = 'checkout') => whiskersPullRequestsQuery({ state: 'all', q }).queryKey

function Probe({ query }: { query: string }) {
  const { commands, ...rest } = usePaletteSearch(query)
  return <output>{JSON.stringify({ ...rest, found: commands.map(({ label }) => label) })}</output>
}

async function searchWith(seed: (queryClient: QueryClient) => void, query = 'checkout') {
  const html = await renderPage(<Probe query={query} />, { seed })
  return JSON.parse(html.replace(/<[^>]*>/g, '').replaceAll('&quot;', '"'))
}

const page = (pages: unknown[]) => ({ pages, pageParams: [null] }) as never

const found = (queryClient: QueryClient, issues: string[], pulls: string[], q?: string) => {
  queryClient.setQueryData(
    issuesKey(q),
    page([{ issues: issues.map((title) => issueRow({ title })), nextCursor: null, total: 1 }]),
  )
  queryClient.setQueryData(
    pullsKey(q),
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

  test('a pasted id opens as that of an issue until the server says whose it is', async () => {
    const id = '6a2b880f-c376-4bad-b3e2-1b7902b8abe7'
    expect((await searchWith(() => {}, id)).found).toEqual([`Open issue ${id}`])
    const ofAnEvent = await searchWith((client) => found(client, ['Checkout fails'], [], id), id)
    expect(ofAnEvent.found).toEqual(['Checkout fails'])
    expect((await searchWith((client) => found(client, [], [], id), id)).found).toEqual([])
  })

  test('a worker that does not answer has not found nothing', async () => {
    const search = await searchWith((queryClient) => {
      failRead(queryClient, issuesKey())
      failRead(queryClient, pullsKey())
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
