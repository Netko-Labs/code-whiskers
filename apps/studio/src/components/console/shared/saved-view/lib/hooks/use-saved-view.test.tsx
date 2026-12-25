import { expect, test } from 'bun:test'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { useSavedView } from './use-saved-view'

function OfferedTeam() {
  const { scopeOwner } = useSavedView({
    section: 'issues',
    params: {},
    read: (params) => params,
    suggestion: '',
  })
  return <p>{scopeOwner ?? 'whoever is first'}</p>
}

test.each([
  ['', 'whoever is first'],
  ['?org=acme-labs', 'acme-labs'],
  ['?scope=acme-labs/checkout', 'acme-labs'],
  ['?scope=project:7', 'acme-labs'],
  // Linked to another organization's repository, so it is that one's.
  ['?org=umbrella&scope=project:7', 'acme-labs'],
  ['?org=umbrella&scope=project:8', 'umbrella'],
])('a query saved at "%s" is shared with %s first', async (search, team) => {
  const html = await renderPage(<OfferedTeam />, {
    search,
    seed: (queryClient) =>
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [
        { id: '7', name: 'checkout-api', repository: 'acme-labs/checkout' },
        { id: '8', name: 'loose-end', repository: null },
      ] as never),
  })
  expect(html).toBe(`<p>${team}</p>`)
})
