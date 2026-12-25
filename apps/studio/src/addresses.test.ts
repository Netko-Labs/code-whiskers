import { describe, expect, test } from 'bun:test'
import { createMemoryHistory, createRouter, isRedirect } from '@tanstack/react-router'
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
  ['/console/memory', 'tab=nope&kind=nope&q={}'],
  ['/console/overview', 'range=nope'],
  ['/console/regressions', 'status=nope&sort=1&tab=nope'],
  ['/console/releases', 'show=nope&environment={}&project={}&q={}&tab=nope'],
  ['/console/services', 'sort=nope&range=nope&environment={}&tab=0'],
  ['/console/traces', 'sort=nope&range=nope&minMs=-1&errors=nope&tab=nope'],
  ['/console/traces/4bf92f3577b34da6', 'span={}&tab=0'],
  ['/console/triage/inbox', 'filter=nope&done=no&q={}'],
])('%s?%s opens the page as it is without a search', (path, search) => {
  expect(searchAt(`${path}?${search}`)).toEqual(searchAt(path))
})

test('the plain address of a page is its own: a visit is not sent on to a longer one', () => {
  const plain = Object.values(routerAt('/console').routesById)
    .map((page) => page.fullPath)
    .filter((path) => path.startsWith('/console') && !path.includes('$'))
  const longer = plain.filter((path) =>
    Object.values(searchAt(path) ?? {}).some((value) => value !== undefined),
  )
  expect(longer).toEqual([])
})

test.each([
  ['/console/issues?tab=1', '/console/issues?status=resolved'],
  ['/console/live-logs?tab=2', '/console/live-logs?levels=warn'],
  ['/console/releases?tab=1&project=7', '/console/releases?show=open&project=7'],
  ['/console/traces?tab=1', '/console/traces?errors=true'],
  ['/console/traces?tab=2', '/console/traces?sort=slowest'],
])('%s, a link of an older console, reads as %s', (older, today) => {
  expect(searchAt(older)).toEqual(searchAt(today))
})

test.each([
  ['/console/alert-rules', '/console/alerts'],
  ['/console/api-keys', '/console/settings/api-keys'],
  ['/console/instance', '/console/settings/general'],
  ['/console/members', '/console/settings/members'],
  ['/console/review-rules', '/console/memory'],
])('%s, a page of an older console, leads to %s', (older, today) => {
  const page = Object.values(routerAt(older).routesById).find(({ fullPath }) => fullPath === older)
  let thrown: unknown
  try {
    page?.options.beforeLoad?.({} as never)
  } catch (error) {
    thrown = error
  }
  expect(isRedirect(thrown) && thrown.options.to).toBe(today)
})

test('the inbox keeps what was asked of it in its address, and writes it the way it is typed', () => {
  const asked = 'filter=reviews&q=stripe%20checkout&done=1&sel=acme%2Fweb%237'
  const search = searchAt(`/console/triage/inbox?${asked}`)
  expect(search).toMatchObject({
    filter: 'reviews',
    q: 'stripe checkout',
    done: 1,
    sel: 'acme/web#7',
  })
  const { href } = routerAt('/console').buildLocation({
    to: '/console/triage/$bucket',
    params: { bucket: 'inbox' },
    search: { filter: 'reviews', q: 'stripe checkout', done: 1 },
  })
  expect(href).toBe('/console/triage/inbox?filter=reviews&q=stripe+checkout&done=1')
})

test('a list the inbox does not have leads to the inbox, not to a page under a false name', () => {
  const { beforeLoad } = routerAt('/console').routesById['/console/triage/$bucket'].options
  const enter = (bucket: string) => {
    try {
      beforeLoad?.({ params: { bucket } } as never)
    } catch (error) {
      return isRedirect(error) ? error.options.params : error
    }
  }
  expect(enter('nope')).toEqual({ bucket: 'inbox' })
  expect(['inbox', 'assigned', 'snoozed'].map(enter)).toEqual([undefined, undefined, undefined])
})

describe('the name on the tab', () => {
  const pages = Object.values(routerAt('/console').routesById).filter(
    ({ options, children }) => options.component && !children,
  )
  const titleOf = (path: string) => {
    const router = routerAt(path.replaceAll('$', 'a-'))
    const matches = router.matchRoutes(router.latestLocation)
    const routes = Object.values(router.routesById)
    const heads = matches.flatMap((at) => routes.find(({ id }) => id === at.routeId)?.options.head)
    const named = heads.flatMap((head) => (head as Head | undefined)?.({ matches }).meta ?? [])
    return named.flatMap(({ title }) => title ?? []).at(-1)
  }

  test('comes from one place for the whole console, or two of them name a page differently', () => {
    const named = pages.filter(
      ({ fullPath, options }) => /^\/console/.test(fullPath) && options.head,
    )
    expect(named.map(({ fullPath }) => fullPath)).toEqual([])
  })

  test('is no other page’s', () => {
    const titles = pages.map(({ fullPath }) => titleOf(fullPath))
    expect(titles.length).toBeGreaterThan(25)
    expect(titles.filter((title, index) => titles.indexOf(title) !== index)).toEqual([])
    expect(titleOf('/console/settings/general')).toBe('General · Settings · CodeWhiskers')
  })
})

type Head = (context: { matches: unknown }) => { meta: { title?: string }[] }
type Search = Record<string, unknown>

/** What the page is handed after following a link, or a menu that changes the address it is on. */
function searchAfter(from: string, to: string, search?: (previous: Search) => Search) {
  const router = routerAt(from)
  const next = { to, search } as Parameters<typeof router.buildLocation>[0]
  return searchAt(router.buildLocation(next).href)
}

describe('the organization in the address', () => {
  const From = '/console/issues?org=acme&scope=acme%2Fweb'

  test('goes along to the next page, as the scope does', () => {
    expect(searchAfter(From, '/console/releases')).toMatchObject({ org: 'acme', scope: 'acme/web' })
    expect(searchAfter('/console/issues?org=acme', '/console/releases')).toMatchObject({
      org: 'acme',
      scope: undefined,
    })
  })

  test('leaves a repository behind that is not its own', () => {
    const pick = (org: string | undefined) =>
      searchAfter(From, '.', (previous) => ({ ...previous, org }))
    expect(pick('other')).toMatchObject({ org: 'other', scope: undefined })
    expect(pick(undefined)).toMatchObject({ org: undefined, scope: 'acme/web' })
  })
})
