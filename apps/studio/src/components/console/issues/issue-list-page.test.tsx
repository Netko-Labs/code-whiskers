import { describe, expect, test } from 'bun:test'
import { whiskersIssuesQuery, whiskersProjectsQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { issueRow } from '../shared/console-fixtures'
import { IssueListPage } from './issue-list-page'

const SEARCH_BOX = 'Message, file or id'
const PAGE = <IssueListPage kind="issues" search={{}} />

/** Two projects without an issue: one was heard from, the other never sent anything. */
const render = (search: string) =>
  renderPage(PAGE, {
    search,
    seed: (queryClient) => {
      const project = { repository: null, keys: [], issues: 0, createdAt: new Date(0) }
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
        { ...project, id: '7', name: 'checkout-api', lastEventAt: new Date(0) },
        { ...project, id: '8', name: 'jobs-worker', lastEventAt: null },
      ])
      for (const projectIds of [undefined, ['7'], ['8'], ['99']]) {
        queryClient.setQueryData(
          whiskersIssuesQuery({ projectIds, status: 'unresolved', sort: 'last_seen' }).queryKey,
          { pages: [{ issues: [], nextCursor: null, total: 0 }], pageParams: [null] },
        )
      }
    },
  })

describe('an issue list with nothing in it', () => {
  test('all is well in one scope: say which, keep the filters, offer the others', async () => {
    const html = await render('?scope=project:7')
    expect(html).toContain('Nothing unresolved in checkout-api')
    expect(html).toContain('Show all repositories')
    expect(html).toContain(SEARCH_BOX)
    expect(await render('')).not.toContain('Show all repositories')
  })

  test.each([
    ['a project that never sent anything', '?scope=project:8', 'jobs-worker'],
    ['a project that is gone', '?scope=project:99', 'Project 99'],
  ])('%s leaves the scope to change, and nothing to filter', async (_, search, scope) => {
    const html = await render(search)
    expect(html).toContain(scope)
    expect(html).toContain('role="toolbar"')
    expect(html).not.toContain(SEARCH_BOX)
    expect(html).not.toContain('Nothing unresolved')
  })
})

test('a title leaves the room beside it to the age: a Hebrew one would start at the far end', async () => {
  const html = await renderPage(PAGE, {
    seed: (queryClient) => {
      const list = whiskersIssuesQuery({ status: 'unresolved', sort: 'last_seen' })
      queryClient.setQueryData(list.queryKey, {
        pages: [{ issues: [issueRow({ title: 'שגיאה בתשלום' })], nextCursor: null, total: 1 }],
        pageParams: [null],
      })
    },
  })
  const [, title = ''] = html.match(/data-slot="row-title" class="([^"]*)">שגיאה/) ?? []
  expect(title.split(' ')).toContain('truncate')
  expect(title.split(' ')).not.toContain('flex-1')
})
