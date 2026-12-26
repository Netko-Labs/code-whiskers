import { describe, expect, test } from 'bun:test'
import { Dialog } from '@code-whiskers/ui/components/dialog'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  type AlertFiring,
  type AlertFiringsFilter,
  alertFiringsQuery,
  alertRuleQuery,
  alertRulesQuery,
} from '@/integrations/alerts-api'
import { type Integration, integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage, wordsOf } from '@/shared/render-page'
import { AT, ruleRow } from '../shared/console-fixtures'
import { ActivityPage } from './activity-page'
import { DestinationsPage } from './destinations-page'
import { RuleEditorPage } from './rule-editor'
import { RulesPage } from './rules-page'
import { useAlertCounts } from './shared/alerts-toolbar/lib'
import { DestinationForm } from './shared/destination-dialog/destination-form'

const ORGANIZATIONS = ['acme', 'umbrella', 'initech'].map((login, index) => ({
  login,
  installationId: index + 1,
}))
const PROJECTS = [
  { id: '7', name: 'checkout-api', repository: 'acme/checkout' },
  { id: '8', name: 'jobs-worker', repository: 'acme/jobs' },
  { id: '9', name: 'hive', repository: 'umbrella/hive' },
  { id: '5', name: 'cron', repository: null },
]
const UMBRELLA = { installationId: 2, organization: 'umbrella' }
const RULES = [
  ruleRow({ id: 'all', name: 'Acme anywhere', state: 'armed' }),
  ruleRow({ id: 'jobs', name: 'Acme jobs', projectIds: ['8'], state: 'firing' }),
  ruleRow({ id: 'hive', name: 'Umbrella anywhere', state: 'firing', ...UMBRELLA }),
]

const destination = (name: string, patch: Partial<Integration> = {}) =>
  ({
    id: name,
    installationId: 1,
    organization: 'acme',
    kind: 'slack',
    name,
    urlHost: 'hooks.slack.com',
    lastDeliveredAt: null,
    lastError: null,
    ...patch,
  }) as Integration
const DESTINATIONS = [
  destination('#acme-ops'),
  destination('#umbrella-ops', { ...UMBRELLA, lastError: 'HTTP 404' }),
]

const firing = (title: string, ruleId: string) =>
  ({
    id: title,
    ruleId,
    ruleName: ruleId,
    trigger: 'new_issue',
    projectId: null,
    title,
    text: '',
    status: 'delivered',
    deliveries: [],
    createdAt: new Date(),
  }) as unknown as AlertFiring
/** What studio answers when it is asked for a place, or for a rule. */
const FIRINGS: [AlertFiringsFilter, AlertFiring[]][] = [
  [{}, [firing('Acme fired', 'all'), firing('Umbrella fired', 'hive')]],
  [{ organization: 'umbrella' }, [firing('Umbrella fired', 'hive')]],
  [{ organization: 'initech' }, []],
  [{ ruleId: 'all' }, [firing('Acme fired', 'all')]],
]

function seed(queryClient: QueryClient) {
  queryClient.setQueryData(organizationsQuery().queryKey, ORGANIZATIONS as never)
  queryClient.setQueryData(whiskersProjectsQuery().queryKey, PROJECTS as never)
  queryClient.setQueryData(alertRulesQuery().queryKey, RULES)
  queryClient.setQueryData(integrationsQuery().queryKey, DESTINATIONS)
  for (const [filter, firings] of FIRINGS) {
    queryClient.setQueryData(alertFiringsQuery(filter).queryKey, firings)
  }
}

function seedWithoutProjects(queryClient: QueryClient) {
  seed(queryClient)
  const { queryKey } = whiskersProjectsQuery()
  queryClient.removeQueries({ queryKey })
  failRead(queryClient, queryKey)
}

const PAGES = {
  rules: <RulesPage />,
  activity: <ActivityPage search={{}} />,
  destinations: <DestinationsPage />,
}
const open = (page: keyof typeof PAGES, search = '') => renderPage(PAGES[page], { search, seed })

describe('with an organization picked', () => {
  test.each([
    ['rules', 'Acme anywhere', 'Umbrella anywhere'],
    ['activity', 'Acme fired', 'Umbrella fired'],
    ['destinations', '#acme-ops', '#umbrella-ops'],
  ] as const)('%s are its own, and those of all of them without', async (page, acme, umbrella) => {
    const all = await open(page)
    expect(all).toContain(acme)
    expect(all).toContain(umbrella)
    const html = await open(page, '?org=umbrella')
    expect(html).toContain(umbrella)
    expect(html).not.toContain(acme)
  })

  test.each([
    ['rules', 'No rule watches initech'],
    ['activity', 'No rule watches initech'],
    ['destinations', 'No destination for initech'],
  ] as const)('that has none, %s say so and lead to all of them', async (page, title) => {
    const html = await open(page, '?org=initech')
    expect(html).toContain(title)
    expect(html).toContain('Show all organizations')
    expect(html).not.toMatch(/No matches|have nowhere to go|New issues in production/)
  })

  test.each([
    ['rules', 'Nobody is told anything yet'],
    ['activity', 'No rule is watching yet'],
    ['destinations', 'Alerts have nowhere to go'],
  ] as const)('and nobody else has any: %s offer the first one', async (page, title) => {
    const html = await renderPage(PAGES[page], {
      search: '?org=initech',
      seed: (queryClient) => {
        seed(queryClient)
        queryClient.setQueryData(alertRulesQuery().queryKey, [])
        queryClient.setQueryData(integrationsQuery().queryKey, [])
      },
    })
    expect(html).toContain(title)
    expect(html).toContain('Scope: ')
    expect(html).not.toContain('Show all organizations')
  })

  test('a link to the alerts of one rule shows them all the same', async () => {
    const page = <ActivityPage search={{ rule: 'all' }} />
    for (const html of [
      await renderPage(page, { search: '?org=umbrella', seed }),
      await renderPage(page, { search: '?scope=acme/jobs', seed: seedWithoutProjects }),
    ]) {
      expect(html).toContain('Acme fired')
      expect(html).not.toContain('Scope: ')
    }
  })
})

/** Hooli's project shows to everybody, its rules and destinations only to who is in it. */
function seedForeign(queryClient: QueryClient) {
  seed(queryClient)
  const parcels = { id: '4', name: 'parcels-api', repository: 'hooli/parcels' }
  queryClient.setQueryData(whiskersProjectsQuery().queryKey, [...PROJECTS, parcels] as never)
  for (const place of [
    { organization: 'hooli' },
    { repository: 'hooli/parcels', projectIds: ['4'] },
  ]) {
    queryClient.setQueryData(alertFiringsQuery(place).queryKey, [])
  }
}

test.each([
  ['rules', 'Alert rules'],
  ['activity', 'Alerts'],
  ['destinations', 'Destinations'],
] as const)(
  'where the viewer is no member, %s say that and call nothing missing',
  async (page, subject) => {
    for (const search of ['?org=hooli', '?scope=project:4']) {
      const words = wordsOf(await renderPage(PAGES[page], { search, seed: seedForeign }))
      expect(words).toContain(
        `${subject} belong to an organization, and hooli is not one of yours here.`,
      )
      expect(words).not.toMatch(/No rule watches|nobody is told|reach nobody|Nothing has fired/)
    }
  },
)

const countsIn = async (search: string, world = seed) => {
  const Counts = () => JSON.stringify(useAlertCounts())
  const html = await renderPage(<Counts />, { search, seed: world })
  return JSON.parse(html.replaceAll('&quot;', '"'))
}

describe('the tabs count what their pages list', () => {
  test('in an organization, a repository and a project', async () => {
    expect(await countsIn('')).toMatchObject({ rules: 3, destinations: 2, firing: 2, failing: 1 })
    expect(await countsIn('?org=acme')).toMatchObject({
      rules: 2,
      destinations: 1,
      firing: 1,
      failing: 0,
    })
    expect(await countsIn('?org=initech')).toMatchObject({ rules: 0, destinations: 0 })
    expect(await countsIn('?scope=acme/checkout')).toMatchObject({ rules: 1, firing: 0 })
    expect(await countsIn('?scope=project:8')).toMatchObject({ rules: 2, firing: 1 })
  })

  test('of a project nobody linked: everybody’s, or those of the organization picked', async () => {
    expect(await countsIn('?scope=project:5')).toMatchObject({ rules: 2, destinations: 2 })
    expect(await countsIn('?scope=project:5&org=acme')).toMatchObject({ rules: 1, destinations: 1 })
  })

  test('where the viewer is no member there is no count, least of all zero', async () => {
    const counts = await countsIn('?org=hooli', seedForeign)
    expect(counts).toEqual({ isBare: false })
  })
})

test('a destination whose URL can no longer be read says so before an alert is lost', async () => {
  const lost = destination('#acme-ops', { isReadable: false, lastDeliveredAt: AT })
  const seedLost = (queryClient: QueryClient) => {
    seed(queryClient)
    queryClient.setQueryData(integrationsQuery().queryKey, [lost])
    queryClient.setQueryData(alertRuleQuery('all').queryKey, RULES[0])
  }
  const picked = <RuleEditorPage ruleId="all" />
  for (const page of [PAGES.destinations, picked]) {
    const words = wordsOf(await renderPage(page, { seed: seedLost }))
    expect(words).toContain('was stored under another ENCRYPTION_KEY: paste its URL again')
    expect(words).not.toContain('delivered')
  }
  expect(await countsIn('', seedLost)).toMatchObject({ destinations: 1, failing: 1 })

  const dialog = (
    <Dialog open>
      <DestinationForm destination={lost} installations={[]} onSaved={() => {}} />
    </Dialog>
  )
  expect(wordsOf(await renderPage(dialog))).toContain('can no longer be read: paste it again')
})

test('one project has the rules that watch it, by name or with all of its organization', async () => {
  const words = wordsOf(await open('rules', '?scope=project:8'))
  expect(words).toContain('Acme anywhere')
  expect(words).toContain('Acme jobs')
  expect(words).not.toContain('Umbrella anywhere')
})

test('which rules watch a repository is not guessed while its projects are unread', async () => {
  for (const page of ['rules', 'activity', 'destinations'] as const) {
    const html = await renderPage(PAGES[page], {
      search: '?scope=acme/checkout',
      seed: seedWithoutProjects,
    })
    expect(html).toContain('Projects did not load')
    expect(html).toContain('Scope: ')
    expect(html).not.toMatch(/No rule watches|Nothing has fired|No destination/)
  }
})

test.each([
  ['rules', 'Alert rules'],
  ['activity', 'Alerts'],
  ['destinations', 'Destinations'],
] as const)('while no organization is connected, %s ask for GitHub', async (page, subject) => {
  const nothing = (queryClient: QueryClient) => {
    seed(queryClient)
    for (const { queryKey } of [organizationsQuery(), alertRulesQuery(), integrationsQuery()]) {
      queryClient.setQueryData(queryKey as readonly unknown[], [])
    }
    queryClient.setQueryData(alertFiringsQuery({}).queryKey, [])
  }
  const words = wordsOf(await renderPage(PAGES[page], { seed: nothing }))
  expect(words).toContain(`${subject} belong to an organization.`)
  expect(words).not.toMatch(/Create a rule|Add a destination/)
})

test('rows wait for no organization, and say whose they are once two have some', async () => {
  const wordsWith = async (page: ReactNode, rules = RULES, destinations = DESTINATIONS) =>
    proseOf(
      await renderPage(page, {
        seed(client) {
          seed(client)
          client.removeQueries({ queryKey: organizationsQuery().queryKey })
          client.setQueryData(alertRulesQuery().queryKey, rules)
          client.setQueryData(integrationsQuery().queryKey, destinations)
        },
      }),
    )
  expect(await wordsWith(PAGES.rules)).toMatch(/Acme anywhere · acme/)
  expect(await wordsWith(PAGES.destinations)).toMatch(/#acme-ops.*acme/)
  expect(await wordsWith(PAGES.rules, RULES.slice(0, 1))).not.toMatch(/Acme anywhere · acme/)
  expect(await wordsWith(PAGES.destinations, [], DESTINATIONS.slice(0, 1))).not.toMatch(/· acme/)
})
