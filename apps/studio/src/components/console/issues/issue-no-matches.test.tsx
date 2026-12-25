import { expect, test } from 'bun:test'
import {
  type IssueStatusFilter,
  whiskersIssuesQuery,
  whiskersIssueTotalQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { proseOf, renderPage } from '@/shared/render-page'
import { IssueListPage } from './issue-list-page'
import type { IssueListKind } from './lib'

const PROJECT = { id: '7', name: 'shop', repository: null, keys: [], issues: 3 }

/** A search that finds nothing under its tab; `elsewhere` once the other tabs were asked as well. */
async function searched(kind: IssueListKind, status: IssueStatusFilter, elsewhere?: number) {
  const isRegressed = kind === 'regressions' || undefined
  const asked = { status, q: 'basket', sort: 'last_seen', isRegressed } as const
  const page = <IssueListPage kind={kind} search={{ q: 'basket', status }} />
  const html = await renderPage(page, {
    seed: (queryClient) => {
      const project = { ...PROJECT, createdAt: new Date(0), lastEventAt: new Date(0) }
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [project])
      queryClient.setQueryData(whiskersIssuesQuery(asked).queryKey, {
        pages: [{ issues: [], nextCursor: null, total: 0 }],
        pageParams: [null],
      })
      const all = whiskersIssueTotalQuery({ ...asked, status: 'all', isRegressed: undefined })
      queryClient.setQueryData(all.queryKey, elsewhere)
    },
  })
  return proseOf(html)
}

test.each([
  ['issues', 'unresolved', 'No unresolved issue matches “basket”.'],
  ['issues', 'archived', 'No archived issue matches “basket”.'],
  ['issues', 'all', 'No issue matches “basket”.'],
  ['regressions', 'unresolved', 'No regression matches “basket”.'],
] as const)('%s, %s: only what was looked through is spoken of', async (kind, status, said) => {
  expect(await searched(kind, status)).toContain(said)
})

test('once the other tabs have answered, it leads to what matches there', async () => {
  const words = await searched('issues', 'unresolved', 1)
  expect(words).toContain('Nothing here, but 1 issue in another status matches.')
  expect(words).toContain('Look in every status')
  expect(words).not.toContain('No unresolved issue')
})
