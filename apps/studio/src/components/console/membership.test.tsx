import { expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { alertFiringsQuery, alertRuleQuery, alertRulesQuery } from '@/integrations/alerts-api'
import {
  integrationsQuery,
  organizationsQuery,
  repositoriesQuery,
  savedQueriesQuery,
} from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { ActivityPage, DestinationsPage, RuleEditorPage, RulesPage } from './alerts'
import { RepositoriesPage, ReviewPage } from './code-review'
import { seedPullRequest } from './code-review/shared/review-fixtures'
import { ruleRow, seedConsole } from './shared/console-fixtures'
import { useSetupSteps } from './shared/setup-checklist'
import { SavedQueriesPage } from './telemetry'

const search = '?org=hooli'
const missed = <ActivityPage search={{ missed: '1' }} />
function seed(client: QueryClient) {
  seedConsole(client, { projects: [{ id: '4', repository: 'hooli/api', name: 'api' } as never] })
  client.setQueryData(integrationsQuery().queryKey, [])
  client.setQueryData(repositoriesQuery().queryKey, [])
  client.setQueryData(savedQueriesQuery().queryKey, [])
  client.setQueryData(alertFiringsQuery({ organization: 'hooli' }).queryKey, [])
}
function foreign(client: QueryClient) {
  seed(client)
  client.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
}
function failed(client: QueryClient) {
  seed(client)
  failRead(client, organizationsQuery().queryKey)
}

test.each([
  ['repositories', <RepositoriesPage key="repositories" search={{}} />],
  ['shared queries', <SavedQueriesPage key="queries" />],
  ['rules', <RulesPage key="rules" />],
  ['destinations', <DestinationsPage key="destinations" />],
] as const)('ownership comes before the first %s', async (_, page) => {
  const html = await renderPage(page, { search, seed: foreign })
  expect(html).toContain('hooli is not one of yours here')
  expect(html).not.toMatch(
    /Nothing saved yet|The App sees no repository|alerts\/new|Add a destination/,
  )
})

test('ownership comes before the missed filter, except on a link to one rule', async () => {
  const words = proseOf(await renderPage(missed, { search, seed: foreign }))
  expect(words).toContain('hooli is not one of yours here')
  expect(words).not.toMatch(/Not delivered 0|No matches/)
  const html = await renderPage(<ActivityPage search={{ rule: 'one', missed: '1' }} />, {
    search,
    seed(client) {
      foreign(client)
      client.setQueryData(alertFiringsQuery({ ruleId: 'one' }).queryKey, [])
    },
  })
  expect(html).toContain('No matches')
})

test('alerts that were read stay where the organizations were not', async () => {
  const html = await renderPage(<ActivityPage search={{}} />, {
    search,
    seed(client) {
      failed(client)
      client.setQueryData(alertFiringsQuery({ organization: 'hooli' }).queryKey, [
        {
          id: 'one',
          ruleId: 'rule-1',
          title: 'New issue in api',
          text: '',
          deliveries: [],
          createdAt: new Date(),
        } as never,
      ])
    },
  })
  expect(html).toContain('New issue in api')
  expect(html).not.toContain('did not load')
})

test('an empty list offers no first step before it is known who is connected', async () => {
  const html = await renderPage(<ActivityPage search={{}} />, {
    seed(client) {
      seed(client)
      client.setQueryData(alertRulesQuery().queryKey, [])
      client.setQueryData(alertFiringsQuery({}).queryKey, [])
    },
  })
  expect(html).not.toMatch(/No rule is watching yet|Nothing has fired|Connect GitHub/)
})

test('an account of one’s own without a repository leads to GitHub, also when it is picked', async () => {
  const html = await renderPage(<RepositoriesPage search={{}} />, {
    search: '?org=acme',
    seed: foreign,
  })
  expect(html).toContain('The App sees no repository')
})

test.each([
  ['alerts', missed],
  ['queries', <SavedQueriesPage key="queries" />],
] as const)('unread membership keeps %s unknown', async (_, page) => {
  for (const world of [seed, failed]) {
    const html = await renderPage(page, { search, seed: world })
    expect(proseOf(html)).not.toMatch(
      /Rules 0|Destinations 0|Not delivered 0|Nothing saved yet|No matches/,
    )
    if (world === failed) expect(html).toContain('Try again')
  }
})
test('a finding is dismissed by the members of its organization, and read by everybody', async () => {
  const pageFor = async (login: string) => {
    const html = await renderPage(<ReviewPage reviewId="bbbbbbb" />, {
      seed(client) {
        seedPullRequest({})(client)
        client.setQueryData(organizationsQuery().queryKey, [{ login } as never])
      },
    })
    return proseOf(html)
  }
  expect(await pageFor('acme')).toContain('Dismiss')
  const theirs = await pageFor('hooli')
  expect(theirs).toContain('The retry charges twice')
  expect(theirs).not.toContain('Dismiss')
})

test('a saved rule can still be edited if the organization list fails', async () => {
  const html = await renderPage(<RuleEditorPage ruleId="one" />, {
    seed(client) {
      failed(client)
      client.setQueryData(alertRuleQuery('one').queryKey, ruleRow({ id: 'one' }))
    },
  })
  expect(html).toContain('<form')
  expect(html).toContain('Try again')
  const [note = ''] = html.match(/<p class="[^"]*">(?:(?!<\/p>).)*Your organizations/s) ?? []
  expect(note).toContain('px-gutter')
})

test('setup does not offer to create alerts in another organization', async () => {
  const Steps = () =>
    useSetupSteps()
      .filter((step) => step.isKnown && !step.isDone)
      .map((step) => step.step)
  expect(await renderPage(<Steps />, { search, seed: foreign })).not.toContain(
    'Add an alert destination',
  )
  expect(await renderPage(<Steps />, { seed: foreign })).toContain('Add an alert destination')
})

test('a failed organization read keeps the link to a rule that loaded', async () => {
  const html = await renderPage(<RulesPage />, {
    search: '?org=acme',
    seed(client) {
      failed(client)
      client.setQueryData(alertRulesQuery().queryKey, [ruleRow()])
    },
  })
  expect(html).toContain('href="/console/alerts/rule-1"')
  expect(html).toContain('Try again')
  expect(html).not.toContain('No destination yet')
})

test('rules without a destination say so, also where the organizations did not load', async () => {
  const html = await renderPage(<RulesPage />, {
    seed(client) {
      failed(client)
      client.setQueryData(alertRulesQuery().queryKey, [ruleRow()])
    },
  })
  expect(html).toContain('No destination yet')
  expect(html).toContain('Your organizations did not load.')
})

test('a search that finds no query is no query that did not load', async () => {
  const words = async (q: string) =>
    proseOf(
      await renderPage(<SavedQueriesPage />, {
        search: `?org=acme&q=${q}`,
        seed(client) {
          failed(client)
          client.setQueryData(savedQueriesQuery().queryKey, [
            {
              id: 'ours',
              name: 'Slow checkouts',
              organization: 'acme',
              section: 'live-logs',
              params: {},
              isShared: true,
              isMine: true,
              createdAt: new Date(0),
            } as never,
          ])
        },
      }),
    )
  expect(await words('slow')).toContain('Slow checkouts')
  expect(await words('fast')).toContain('No matches')
})

test('what loaded stays readable beside the membership retry', async () => {
  for (const [page, name] of [
    [<DestinationsPage key="places" />, '#ops'],
    [<SavedQueriesPage key="saved" />, 'My errors'],
  ] as const) {
    const html = await renderPage(page, {
      search,
      seed(client) {
        failed(client)
        client.setQueryData(integrationsQuery().queryKey, [
          {
            id: 'ops',
            name: '#ops',
            organization: 'hooli',
            kind: 'slack',
            urlHost: 'hooks.slack.com',
            lastDeliveredAt: null,
            lastError: null,
          } as never,
        ])
        client.setQueryData(savedQueriesQuery().queryKey, [
          {
            id: 'mine',
            name: 'My errors',
            organization: null,
            section: 'live-logs',
            params: {},
            isShared: false,
            isMine: true,
            createdAt: new Date(0),
          } as never,
        ])
      },
    })
    expect(html).toContain(name)
    expect(html).toContain('Try again')
  }
})
