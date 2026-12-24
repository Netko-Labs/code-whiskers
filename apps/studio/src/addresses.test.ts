import { expect, test } from 'bun:test'
import { createMemoryHistory, createRouter } from '@tanstack/react-router'
import { getContext } from '@/integrations/tanstack-query'
import { routeTree } from './routeTree.gen'

function routerAt(address: string) {
  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [address] }),
    context: getContext(),
  })
}

/** What the page is handed: the router lays the parsed search over the address as it was typed. */
function searchAt(address: string) {
  const router = routerAt(address)
  return router.matchRoutes(router.latestLocation).at(-1)?.search
}

test.each([
  ['/console/alerts/activity', 'missed=yes&rule=checkout'],
  ['/console/alerts/new', 'template=nope'],
  ['/console/issues', 'status=nope&sort=1&tab=nope'],
  ['/console/issues/9f1c', 'event={}'],
  ['/console/live-logs', 'levels=nope&view=nope&attrs=nope&from=2&to=1&tab=nope'],
  ['/console/overview', 'range=nope'],
  ['/console/regressions', 'status=nope&sort=1&tab=nope'],
  ['/console/services', 'sort=nope&range=nope&environment={}&tab=0'],
  ['/console/traces', 'sort=nope&range=nope&minMs=-1&errors=nope&tab=nope'],
  ['/console/traces/4bf92f3577b34da6', 'span={}&tab=0'],
  ['/console/triage/inbox', 'filter=nope'],
])('%s?%s opens the page as it is without a search', (path, search) => {
  expect(searchAt(`${path}?${search}`)).toEqual(searchAt(path))
})

test.each([
  ['/console/issues?tab=1', '/console/issues?status=resolved'],
  ['/console/live-logs?tab=2', '/console/live-logs?levels=warn'],
  ['/console/traces?tab=1', '/console/traces?errors=true'],
  ['/console/traces?tab=2', '/console/traces?sort=slowest'],
])('%s, a link of an older console, reads as %s', (older, today) => {
  expect(searchAt(older)).toEqual(searchAt(today))
})

test('a page of one thing leaves its first title to the address, or every such tab has the same', () => {
  const pages = Object.values(routerAt('/console').routesById)
  const fixed = pages.filter((page) => page.fullPath.includes('$') && page.options.head)
  expect(fixed.map((page) => page.fullPath)).toEqual([])
})
