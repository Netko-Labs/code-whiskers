import { afterEach, beforeEach, expect, setSystemTime, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WhiskersProject } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import {
  AT,
  type ConsoleSeed,
  issueRow,
  pullRow,
  reviewRow,
  seedConsole,
} from '../../../shared/console-fixtures'
import { resolveScope } from '../../../shared/console-scope'
import { ALL_ORGANIZATIONS } from '../values'
import { useNavCounts } from './use-nav-counts'
import { useNavProjects } from './use-nav-projects'
import { useNotifications } from './use-notifications'
import { useOrgChoices } from './use-org-choices'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

const projects = [
  { id: '7', name: 'shop', repository: 'acme/web' },
  { id: '8', name: 'hive', repository: 'umbrella/hive' },
] as WhiskersProject[]
const ACME = issueRow({ id: 'a', projectId: '7', title: 'Cart is empty' })
const UMBRELLA = issueRow({ id: 'u', projectId: '8', title: 'Queue is stuck' })
const LISTS: ConsoleSeed = {
  projects,
  waiting: [ACME, UMBRELLA],
  pulls: [
    pullRow({ latest: reviewRow({ title: 'Round tax per line' }) }),
    pullRow({ id: 'pull-2', owner: 'umbrella', repo: 'hive', number: 8, title: 'Drain first' }),
  ],
}

/** What stands around every page, in words, for whoever opens this address. */
async function shellAt(search: string): Promise<Record<string, string>> {
  let around: Record<string, string> = {}
  const Shell = () => {
    const { notes } = useNotifications()
    around = {
      inbox: useNavCounts()['/console/triage/inbox'] ?? '',
      projects: useNavProjects()
        .map(({ label }) => label)
        .join(),
      bell: notes.map(({ title }) => title).join(),
    }
    return null
  }
  await renderPage(<Shell />, {
    search,
    seed: (queryClient) => {
      seedConsole(queryClient, LISTS)
      // The worker is asked for issues by project, and answers with those of the organization alone.
      const scope = resolveScope(null, projects, 'acme')
      seedConsole(queryClient, { ...LISTS, waiting: [ACME], scope })
    },
  })
  return around
}

test('the sidebar and the bell are about the organization that is picked', async () => {
  expect(await shellAt('')).toEqual({
    inbox: '4',
    projects: 'hive,shop,All projects',
    bell: 'Cart is empty,Queue is stuck,Add checkout,Drain first',
  })
  expect(await shellAt('?org=acme')).toEqual({
    inbox: '2',
    projects: 'shop,All projects',
    bell: 'Cart is empty,Add checkout',
  })
})

/** Where picking this one in the menu leads; on a server the router only says so. */
async function addressAfter(address: string, login: string): Promise<string | undefined> {
  const history = createMemoryHistory({ initialEntries: [address] })
  const Menu = () => {
    useOrgChoices().pick({ ...ALL_ORGANIZATIONS, login })
    return null
  }
  const router = createRouter({ routeTree: createRootRoute({ component: Menu }), history })
  const asked = spyOn(router, 'navigate').mockResolvedValue()
  await router.load()
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const [to] = asked.mock.calls[0] ?? []
  return to && router.buildLocation(to).href
}

test('the one that is picked goes into the address, so a reload and a link show the same', async () => {
  expect(await addressAfter('/?q=late', 'acme')).toBe('/?q=late&org=acme')
  expect(await addressAfter('/?org=acme&q=late', '')).toBe('/?q=late')
})
